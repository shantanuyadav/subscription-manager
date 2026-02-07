"""
Guild Synchronization Service.

Handles syncing Discord guild data to the database:
- Sync all guild roles
- Sync all guild members (batched for 3000+ members)
- Sync all guild channels
- Auto-create Client records for VIP-role members
"""

import logging
from datetime import datetime
from typing import Optional, List, Dict, Any, Set
from uuid import UUID, uuid4

import discord
from sqlalchemy import select, func, and_, delete
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    DiscordGuild,
    Client,
)
from models.discord import DiscordRole, DiscordMember, DiscordChannel
from .ticket_detector import TicketDetector

logger = logging.getLogger(__name__)


def _strip_tz(dt: Optional[datetime]) -> Optional[datetime]:
    """Strip timezone info from datetime for naive TIMESTAMP columns."""
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.replace(tzinfo=None)
    return dt


class GuildSyncService:
    """
    Service for syncing Discord guild data (roles, members, channels) to the database.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    # ========== ROLE SYNC ==========

    async def sync_roles(
        self,
        guild: discord.Guild,
        guild_record: DiscordGuild
    ) -> Dict[str, int]:
        """
        Sync all roles from a Discord guild to the database.

        Returns:
            Summary dict with counts: {synced, created, updated, removed}
        """
        print(f"[Guild Sync] Syncing roles for {guild.name}...")

        # Pre-load existing roles
        result = await self.db.execute(
            select(DiscordRole).where(DiscordRole.guild_id == guild_record.id)
        )
        existing_roles = {r.role_id: r for r in result.scalars().all()}

        created = 0
        updated = 0
        discord_role_ids = set()

        for role in guild.roles:
            role_id_str = str(role.id)
            discord_role_ids.add(role_id_str)

            # Count members with this role
            member_count = len(role.members) if hasattr(role, 'members') else 0

            if role_id_str in existing_roles:
                # Update existing
                db_role = existing_roles[role_id_str]
                db_role.role_name = role.name
                db_role.color = role.color.value if role.color else 0
                db_role.position = role.position
                db_role.is_hoisted = role.hoist
                db_role.is_managed = role.managed
                db_role.is_mentionable = role.mentionable
                db_role.member_count = member_count
                updated += 1
            else:
                # Create new
                db_role = DiscordRole(
                    id=uuid4(),
                    guild_id=guild_record.id,
                    role_id=role_id_str,
                    role_name=role.name,
                    color=role.color.value if role.color else 0,
                    position=role.position,
                    is_hoisted=role.hoist,
                    is_managed=role.managed,
                    is_mentionable=role.mentionable,
                    member_count=member_count,
                )
                self.db.add(db_role)
                created += 1

        # Remove roles no longer in Discord
        removed = 0
        for role_id_str, db_role in existing_roles.items():
            if role_id_str not in discord_role_ids:
                await self.db.delete(db_role)
                removed += 1

        await self.db.flush()

        # Update guild
        guild_record.last_role_sync_at = datetime.utcnow()
        await self.db.commit()

        summary = {
            "synced": created + updated,
            "created": created,
            "updated": updated,
            "removed": removed,
        }
        print(f"[Guild Sync] Roles sync complete: {summary}")
        return summary

    # ========== MEMBER SYNC (BATCHED) ==========

    async def sync_members(
        self,
        guild: discord.Guild,
        guild_record: DiscordGuild,
        batch_size: int = 200
    ) -> Dict[str, int]:
        """
        Sync all members from a Discord guild. Handles 3000+ members efficiently.

        Strategy:
        1. Pre-load all existing records into dict (single query)
        2. Pre-load VIP/staff role IDs
        3. Process guild.members in batches of 200
        4. Auto-create Clients for VIP members

        Returns:
            Summary dict: {synced, created, updated, left, clients_created}
        """
        print(f"[Guild Sync] Syncing members for {guild.name} ({guild.member_count} members)...")

        # Pre-load existing members (single query)
        result = await self.db.execute(
            select(DiscordMember).where(DiscordMember.guild_id == guild_record.id)
        )
        existing_members = {m.discord_id: m for m in result.scalars().all()}

        # Pre-load VIP and staff role IDs
        vip_role_ids = await self._get_vip_role_ids(guild_record.id)
        staff_role_ids = await self._get_staff_role_ids(guild_record.id)

        print(f"[Guild Sync] VIP role IDs: {vip_role_ids}")
        print(f"[Guild Sync] Staff role IDs: {staff_role_ids}")

        created = 0
        updated = 0
        clients_created = 0
        discord_member_ids = set()
        batch_count = 0

        members_list = list(guild.members)
        total = len(members_list)

        for i, member in enumerate(members_list):
            member_id_str = str(member.id)
            discord_member_ids.add(member_id_str)

            member_role_ids = [str(r.id) for r in member.roles]
            is_vip = bool(vip_role_ids & set(member_role_ids))
            is_staff = bool(staff_role_ids & set(member_role_ids))

            if member_id_str in existing_members:
                # Update existing
                db_member = existing_members[member_id_str]
                db_member.username = member.name
                db_member.display_name = member.display_name if hasattr(member, 'display_name') else None
                db_member.avatar = str(member.display_avatar.url) if member.display_avatar else None
                db_member.is_bot = member.bot
                db_member.role_ids = member_role_ids
                db_member.is_vip = is_vip
                db_member.is_staff = is_staff
                db_member.is_in_guild = True
                db_member.left_at = None
                updated += 1
            else:
                # Create new
                db_member = DiscordMember(
                    id=uuid4(),
                    guild_id=guild_record.id,
                    discord_id=member_id_str,
                    username=member.name,
                    display_name=member.display_name if hasattr(member, 'display_name') else None,
                    discriminator=str(member.discriminator) if hasattr(member, 'discriminator') and member.discriminator else None,
                    avatar=str(member.display_avatar.url) if member.display_avatar else None,
                    is_bot=member.bot,
                    role_ids=member_role_ids,
                    is_vip=is_vip,
                    is_staff=is_staff,
                    joined_at=_strip_tz(member.joined_at),
                    is_in_guild=True,
                )
                self.db.add(db_member)
                existing_members[member_id_str] = db_member
                created += 1

            # Auto-create client for VIP members
            if is_vip and guild_record.auto_create_clients_for_vip:
                client = await self._ensure_client_for_member(db_member, member)
                if client and not db_member.client_id:
                    clients_created += 1

            batch_count += 1
            if batch_count >= batch_size:
                await self.db.flush()
                batch_count = 0
                print(f"[Guild Sync] Progress: {i + 1}/{total} members processed")

        # Flush remaining
        if batch_count > 0:
            await self.db.flush()

        # Mark members who left
        left = 0
        for member_id_str, db_member in existing_members.items():
            if member_id_str not in discord_member_ids and db_member.is_in_guild:
                db_member.is_in_guild = False
                db_member.left_at = datetime.utcnow()
                left += 1

        # Update guild stats
        guild_record.total_members = len(discord_member_ids)
        guild_record.vip_members = sum(
            1 for m in existing_members.values()
            if m.is_vip and m.is_in_guild
        )
        guild_record.last_member_sync_at = datetime.utcnow()

        await self.db.commit()

        summary = {
            "synced": created + updated,
            "created": created,
            "updated": updated,
            "left": left,
            "clients_created": clients_created,
            "total_members": len(discord_member_ids),
            "vip_members": guild_record.vip_members,
        }
        print(f"[Guild Sync] Members sync complete: {summary}")
        return summary

    async def _get_vip_role_ids(self, guild_db_id: UUID) -> Set[str]:
        """Get set of Discord role IDs marked as VIP."""
        result = await self.db.execute(
            select(DiscordRole.role_id).where(
                and_(
                    DiscordRole.guild_id == guild_db_id,
                    DiscordRole.is_vip == True,
                )
            )
        )
        return set(result.scalars().all())

    async def _get_staff_role_ids(self, guild_db_id: UUID) -> Set[str]:
        """Get set of Discord role IDs marked as staff."""
        result = await self.db.execute(
            select(DiscordRole.role_id).where(
                and_(
                    DiscordRole.guild_id == guild_db_id,
                    DiscordRole.is_staff == True,
                )
            )
        )
        return set(result.scalars().all())

    async def _ensure_client_for_member(
        self,
        member_record: DiscordMember,
        discord_member: discord.Member
    ) -> Optional[Client]:
        """
        Ensure a Client record exists for a VIP member.

        1. If member already linked to client → return existing
        2. Search Client by discord_id → link if found
        3. Create new Client if not found
        """
        # Already linked
        if member_record.client_id:
            result = await self.db.execute(
                select(Client).where(Client.id == member_record.client_id)
            )
            client = result.scalar_one_or_none()
            if client:
                # Update discord info
                client.discord_username = discord_member.name
                client.discord_avatar = str(discord_member.display_avatar.url) if discord_member.display_avatar else None
                return client

        # Search by discord_id
        discord_id_str = str(discord_member.id)
        result = await self.db.execute(
            select(Client).where(Client.discord_id == discord_id_str).limit(1)
        )
        client = result.scalar_one_or_none()

        if client:
            # Link existing client
            member_record.client_id = client.id
            client.discord_username = discord_member.name
            client.discord_avatar = str(discord_member.display_avatar.url) if discord_member.display_avatar else None
            return client

        # Search by username fallback
        result = await self.db.execute(
            select(Client).where(Client.discord_username == discord_member.name).limit(1)
        )
        client = result.scalar_one_or_none()

        if client:
            member_record.client_id = client.id
            if not client.discord_id:
                client.discord_id = discord_id_str
            client.discord_avatar = str(discord_member.display_avatar.url) if discord_member.display_avatar else None
            return client

        # Create new client
        display = discord_member.display_name if hasattr(discord_member, 'display_name') else discord_member.name
        client = Client(
            id=uuid4(),
            name=display or discord_member.name,
            discord_id=discord_id_str,
            discord_username=discord_member.name,
            discord_avatar=str(discord_member.display_avatar.url) if discord_member.display_avatar else None,
            status="active",
            tags={"auto_created": True, "source": "vip_role_sync"},
        )
        self.db.add(client)
        await self.db.flush()

        member_record.client_id = client.id
        print(f"[Guild Sync] Auto-created client '{client.name}' for VIP member {discord_member.name}")
        return client

    # ========== SINGLE MEMBER SYNC (real-time events) ==========

    async def sync_single_member(
        self,
        member: discord.Member,
        guild_record: DiscordGuild
    ) -> Optional[DiscordMember]:
        """Sync a single member (used by real-time events like on_member_join)."""
        member_id_str = str(member.id)

        # Check if exists
        result = await self.db.execute(
            select(DiscordMember).where(
                and_(
                    DiscordMember.guild_id == guild_record.id,
                    DiscordMember.discord_id == member_id_str,
                )
            )
        )
        db_member = result.scalar_one_or_none()

        # Get VIP/staff role IDs
        vip_role_ids = await self._get_vip_role_ids(guild_record.id)
        staff_role_ids = await self._get_staff_role_ids(guild_record.id)

        member_role_ids = [str(r.id) for r in member.roles]
        is_vip = bool(vip_role_ids & set(member_role_ids))
        is_staff = bool(staff_role_ids & set(member_role_ids))

        if db_member:
            db_member.username = member.name
            db_member.display_name = member.display_name if hasattr(member, 'display_name') else None
            db_member.avatar = str(member.display_avatar.url) if member.display_avatar else None
            db_member.role_ids = member_role_ids
            db_member.is_vip = is_vip
            db_member.is_staff = is_staff
            db_member.is_in_guild = True
            db_member.left_at = None
        else:
            db_member = DiscordMember(
                id=uuid4(),
                guild_id=guild_record.id,
                discord_id=member_id_str,
                username=member.name,
                display_name=member.display_name if hasattr(member, 'display_name') else None,
                discriminator=str(member.discriminator) if hasattr(member, 'discriminator') and member.discriminator else None,
                avatar=str(member.display_avatar.url) if member.display_avatar else None,
                is_bot=member.bot,
                role_ids=member_role_ids,
                is_vip=is_vip,
                is_staff=is_staff,
                joined_at=_strip_tz(member.joined_at),
                is_in_guild=True,
            )
            self.db.add(db_member)

        # Auto-create client for VIP
        if is_vip and guild_record.auto_create_clients_for_vip:
            await self._ensure_client_for_member(db_member, member)

        await self.db.flush()
        await self.db.commit()

        print(f"[Guild Sync] Synced member: {member.name} (VIP={is_vip})")
        return db_member

    async def handle_member_leave(
        self,
        member: discord.Member,
        guild_record: DiscordGuild
    ) -> None:
        """Handle member leaving the guild."""
        result = await self.db.execute(
            select(DiscordMember).where(
                and_(
                    DiscordMember.guild_id == guild_record.id,
                    DiscordMember.discord_id == str(member.id),
                )
            )
        )
        db_member = result.scalar_one_or_none()

        if db_member:
            db_member.is_in_guild = False
            db_member.left_at = datetime.utcnow()
            # Keep client record - don't delete
            await self.db.commit()
            print(f"[Guild Sync] Member left: {member.name}")

    async def handle_member_role_change(
        self,
        member: discord.Member,
        guild_record: DiscordGuild,
        before_roles: List[str],
        after_roles: List[str]
    ) -> Optional[Client]:
        """
        Handle when a member's roles change.
        KEY method for real-time VIP detection.
        """
        # Get VIP role IDs
        vip_role_ids = await self._get_vip_role_ids(guild_record.id)
        staff_role_ids = await self._get_staff_role_ids(guild_record.id)

        before_set = set(before_roles)
        after_set = set(after_roles)

        was_vip = bool(vip_role_ids & before_set)
        is_vip_now = bool(vip_role_ids & after_set)
        was_staff = bool(staff_role_ids & before_set)
        is_staff_now = bool(staff_role_ids & after_set)

        # Update member record
        result = await self.db.execute(
            select(DiscordMember).where(
                and_(
                    DiscordMember.guild_id == guild_record.id,
                    DiscordMember.discord_id == str(member.id),
                )
            )
        )
        db_member = result.scalar_one_or_none()

        if not db_member:
            # Member not in DB yet - do a full sync for this member
            db_member = await self.sync_single_member(member, guild_record)
            return None

        # Update roles
        db_member.role_ids = list(after_set)
        db_member.is_vip = is_vip_now
        db_member.is_staff = is_staff_now
        db_member.username = member.name
        db_member.display_name = member.display_name if hasattr(member, 'display_name') else None
        db_member.avatar = str(member.display_avatar.url) if member.display_avatar else None

        client = None

        # Gained VIP role
        if is_vip_now and not was_vip:
            print(f"[Guild Sync] Member {member.name} gained VIP role!")
            if guild_record.auto_create_clients_for_vip:
                client = await self._ensure_client_for_member(db_member, member)

        # Lost VIP role - keep client, just update flag
        elif was_vip and not is_vip_now:
            print(f"[Guild Sync] Member {member.name} lost VIP role")

        await self.db.commit()
        return client

    # ========== CHANNEL SYNC ==========

    async def sync_channels(
        self,
        guild: discord.Guild,
        guild_record: DiscordGuild,
        detector: Optional[TicketDetector] = None
    ) -> Dict[str, int]:
        """
        Sync all channels from a Discord guild to the database.
        """
        print(f"[Guild Sync] Syncing channels for {guild.name}...")

        # Pre-load existing channels
        result = await self.db.execute(
            select(DiscordChannel).where(DiscordChannel.guild_id == guild_record.id)
        )
        existing_channels = {c.channel_id: c for c in result.scalars().all()}

        created = 0
        updated = 0
        discord_channel_ids = set()

        all_channels = guild.channels
        for channel in all_channels:
            channel_id_str = str(channel.id)
            discord_channel_ids.add(channel_id_str)

            # Determine channel type
            channel_type = "text"
            if isinstance(channel, discord.VoiceChannel):
                channel_type = "voice"
            elif isinstance(channel, discord.CategoryChannel):
                channel_type = "category"
            elif isinstance(channel, discord.ForumChannel):
                channel_type = "forum"
            elif isinstance(channel, discord.StageChannel):
                channel_type = "stage"
            elif isinstance(channel, discord.TextChannel):
                channel_type = "text"

            # Get category info
            category_id = None
            category_name = None
            if hasattr(channel, 'category') and channel.category:
                category_id = str(channel.category.id)
                category_name = channel.category.name

            # Check if ticket channel
            is_ticket = False
            if detector and isinstance(channel, discord.TextChannel):
                is_ticket = detector.is_ticket_channel(channel)

            # Get topic
            topic = None
            if hasattr(channel, 'topic'):
                topic = channel.topic

            # Is NSFW
            is_nsfw = getattr(channel, 'nsfw', False) or getattr(channel, 'is_nsfw', lambda: False)()

            if channel_id_str in existing_channels:
                db_channel = existing_channels[channel_id_str]
                db_channel.channel_name = channel.name
                db_channel.channel_type = channel_type
                db_channel.category_id = category_id
                db_channel.category_name = category_name
                db_channel.position = channel.position
                db_channel.topic = topic
                db_channel.is_nsfw = is_nsfw
                db_channel.is_ticket_channel = is_ticket
                updated += 1
            else:
                db_channel = DiscordChannel(
                    id=uuid4(),
                    guild_id=guild_record.id,
                    channel_id=channel_id_str,
                    channel_name=channel.name,
                    channel_type=channel_type,
                    category_id=category_id,
                    category_name=category_name,
                    position=channel.position,
                    topic=topic,
                    is_nsfw=is_nsfw,
                    is_ticket_channel=is_ticket,
                )
                self.db.add(db_channel)
                created += 1

        # Remove channels no longer in Discord
        removed = 0
        for channel_id_str, db_channel in existing_channels.items():
            if channel_id_str not in discord_channel_ids:
                await self.db.delete(db_channel)
                removed += 1

        await self.db.flush()

        guild_record.last_channel_sync_at = datetime.utcnow()
        await self.db.commit()

        summary = {
            "synced": created + updated,
            "created": created,
            "updated": updated,
            "removed": removed,
        }
        print(f"[Guild Sync] Channels sync complete: {summary}")
        return summary

    # ========== FULL GUILD SYNC ==========

    async def full_guild_sync(
        self,
        guild: discord.Guild,
        guild_record: DiscordGuild,
        detector: Optional[TicketDetector] = None
    ) -> Dict[str, Any]:
        """
        Run complete sync: roles first, then members (needs roles for VIP detection), then channels.
        """
        print(f"[Guild Sync] Starting full guild sync for {guild.name}...")
        results = {}

        try:
            results["roles"] = await self.sync_roles(guild, guild_record)
        except Exception as e:
            print(f"[Guild Sync] Error syncing roles: {e}")
            import traceback
            traceback.print_exc()
            results["roles"] = {"error": str(e)}

        try:
            results["members"] = await self.sync_members(guild, guild_record)
        except Exception as e:
            print(f"[Guild Sync] Error syncing members: {e}")
            import traceback
            traceback.print_exc()
            results["members"] = {"error": str(e)}

        try:
            results["channels"] = await self.sync_channels(guild, guild_record, detector)
        except Exception as e:
            print(f"[Guild Sync] Error syncing channels: {e}")
            import traceback
            traceback.print_exc()
            results["channels"] = {"error": str(e)}

        print(f"[Guild Sync] Full guild sync complete: {results}")
        return results
