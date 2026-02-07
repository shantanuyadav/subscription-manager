"""
Discord Service for managing Discord integration.

Provides high-level operations for:
- Bot management
- Guild configuration
- Ticket sync operations
- Roles, members, channels queries
"""

import logging
from typing import Optional, List, Dict, Any
from uuid import UUID, uuid4
from datetime import datetime

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from models import (
    DiscordGuild,
    DiscordTicket,
    TicketMessage,
    DiscordBotSettings,
    Client,
    TicketStatus,
    DiscordRole,
    DiscordMember,
    DiscordChannel,
)

logger = logging.getLogger(__name__)


class DiscordService:
    """
    High-level service for Discord integration management.
    """

    def __init__(self, db: AsyncSession):
        """
        Initialize Discord service.

        Args:
            db: Database session
        """
        self.db = db

    # ==================== Bot Settings ====================

    async def get_bot_settings(self) -> Optional[DiscordBotSettings]:
        """Get bot settings (singleton)."""
        result = await self.db.execute(select(DiscordBotSettings).limit(1))
        return result.scalar_one_or_none()

    async def get_or_create_bot_settings(self) -> DiscordBotSettings:
        """Get or create bot settings."""
        settings = await self.get_bot_settings()
        if not settings:
            settings = DiscordBotSettings(id=uuid4())
            self.db.add(settings)
            await self.db.commit()
            await self.db.refresh(settings)
        return settings

    async def update_bot_settings(
        self,
        bot_token: Optional[str] = None,
        gemini_api_key: Optional[str] = None,
        is_enabled: Optional[bool] = None,
        global_auto_sync: Optional[bool] = None,
    ) -> DiscordBotSettings:
        """Update bot settings."""
        settings = await self.get_or_create_bot_settings()

        if bot_token is not None:
            settings.bot_token = bot_token
        if gemini_api_key is not None:
            settings.default_gemini_api_key = gemini_api_key
        if is_enabled is not None:
            settings.is_enabled = is_enabled
        if global_auto_sync is not None:
            settings.global_auto_sync = global_auto_sync

        await self.db.commit()
        await self.db.refresh(settings)
        return settings

    async def get_bot_status(self) -> Dict[str, Any]:
        """Get current bot status."""
        settings = await self.get_bot_settings()

        return {
            "is_enabled": settings.is_enabled if settings else False,
            "connection_status": settings.connection_status if settings else "disconnected",
            "last_connected_at": settings.last_connected_at.isoformat() if settings and settings.last_connected_at else None,
            "has_token": bool(settings.bot_token) if settings else False,
            "has_gemini_key": bool(settings.default_gemini_api_key) if settings else False,
        }

    # ==================== Guild Management ====================

    async def get_guilds(self) -> List[DiscordGuild]:
        """Get all registered guilds."""
        result = await self.db.execute(
            select(DiscordGuild).order_by(DiscordGuild.guild_name)
        )
        return result.scalars().all()

    async def get_guild(self, guild_id: str) -> Optional[DiscordGuild]:
        """Get guild by Discord guild ID."""
        result = await self.db.execute(
            select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
        )
        return result.scalar_one_or_none()

    async def get_guild_by_uuid(self, uuid: UUID) -> Optional[DiscordGuild]:
        """Get guild by database UUID."""
        result = await self.db.execute(
            select(DiscordGuild).where(DiscordGuild.id == uuid)
        )
        return result.scalar_one_or_none()

    async def update_guild_settings(
        self,
        guild_id: str,
        ticket_channel_prefix: Optional[str] = None,
        ticket_category_ids: Optional[List[str]] = None,
        staff_role_ids: Optional[List[str]] = None,
        auto_sync_enabled: Optional[bool] = None,
        sync_on_close: Optional[bool] = None,
        gemini_api_key: Optional[str] = None,
        auto_summarize: Optional[bool] = None,
        member_sync_enabled: Optional[bool] = None,
        channel_sync_enabled: Optional[bool] = None,
        auto_create_clients_for_vip: Optional[bool] = None,
    ) -> Optional[DiscordGuild]:
        """Update guild settings."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return None

        if ticket_channel_prefix is not None:
            guild.ticket_channel_prefix = ticket_channel_prefix
        if ticket_category_ids is not None:
            guild.ticket_category_ids = ticket_category_ids
        if staff_role_ids is not None:
            guild.staff_role_ids = staff_role_ids
        if auto_sync_enabled is not None:
            guild.auto_sync_enabled = auto_sync_enabled
        if sync_on_close is not None:
            guild.sync_on_close = sync_on_close
        if gemini_api_key is not None:
            guild.gemini_api_key = gemini_api_key
        if auto_summarize is not None:
            guild.auto_summarize = auto_summarize
        if member_sync_enabled is not None:
            guild.member_sync_enabled = member_sync_enabled
        if channel_sync_enabled is not None:
            guild.channel_sync_enabled = channel_sync_enabled
        if auto_create_clients_for_vip is not None:
            guild.auto_create_clients_for_vip = auto_create_clients_for_vip

        await self.db.commit()
        await self.db.refresh(guild)
        return guild

    async def get_guild_stats(self, guild_id: str) -> Dict[str, Any]:
        """Get statistics for a guild."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return {}

        # Count tickets
        ticket_count = await self.db.execute(
            select(func.count(DiscordTicket.id))
            .where(DiscordTicket.discord_guild_id == guild_id)
        )
        total_tickets = ticket_count.scalar() or 0

        # Count open tickets
        open_count = await self.db.execute(
            select(func.count(DiscordTicket.id))
            .where(and_(
                DiscordTicket.discord_guild_id == guild_id,
                DiscordTicket.status == TicketStatus.OPEN
            ))
        )
        open_tickets = open_count.scalar() or 0

        # Count messages
        message_count = await self.db.execute(
            select(func.count(TicketMessage.id))
            .where(TicketMessage.guild_id == guild.id)
        )
        total_messages = message_count.scalar() or 0

        return {
            "guild_id": guild_id,
            "guild_name": guild.guild_name,
            "total_tickets": total_tickets,
            "open_tickets": open_tickets,
            "closed_tickets": total_tickets - open_tickets,
            "total_messages": total_messages,
            "last_sync_at": guild.last_sync_at.isoformat() if guild.last_sync_at else None,
            "auto_sync_enabled": guild.auto_sync_enabled,
        }

    # ==================== Roles ====================

    async def get_guild_roles(self, guild_id: str) -> List[DiscordRole]:
        """Get all roles for a guild, sorted by position (highest first)."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return []

        result = await self.db.execute(
            select(DiscordRole)
            .where(DiscordRole.guild_id == guild.id)
            .order_by(DiscordRole.position.desc())
        )
        return result.scalars().all()

    async def update_role_flags(
        self, guild_id: str, role_id: str, updates: Dict[str, Any]
    ) -> Optional[DiscordRole]:
        """Update role VIP/staff/auto_create flags."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return None

        result = await self.db.execute(
            select(DiscordRole).where(
                and_(
                    DiscordRole.guild_id == guild.id,
                    DiscordRole.role_id == role_id,
                )
            )
        )
        role = result.scalar_one_or_none()
        if not role:
            return None

        if "is_vip" in updates:
            role.is_vip = updates["is_vip"]
        if "is_staff" in updates:
            role.is_staff = updates["is_staff"]
        if "auto_create_client" in updates:
            role.auto_create_client = updates["auto_create_client"]

        await self.db.commit()
        await self.db.refresh(role)
        return role

    # ==================== Members ====================

    async def get_guild_members(
        self,
        guild_id: str,
        search: Optional[str] = None,
        is_vip: Optional[bool] = None,
        is_staff: Optional[bool] = None,
        has_client: Optional[bool] = None,
        in_guild: Optional[bool] = None,
        is_bot: Optional[bool] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> List[DiscordMember]:
        """Get members with filters and pagination."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return []

        query = (
            select(DiscordMember)
            .options(selectinload(DiscordMember.client))
            .where(DiscordMember.guild_id == guild.id)
        )

        if search:
            query = query.where(
                or_(
                    DiscordMember.username.ilike(f"%{search}%"),
                    DiscordMember.display_name.ilike(f"%{search}%"),
                    DiscordMember.discord_id.ilike(f"%{search}%"),
                )
            )

        if is_vip is not None:
            query = query.where(DiscordMember.is_vip == is_vip)
        if is_staff is not None:
            query = query.where(DiscordMember.is_staff == is_staff)
        if in_guild is not None:
            query = query.where(DiscordMember.is_in_guild == in_guild)
        if is_bot is not None:
            query = query.where(DiscordMember.is_bot == is_bot)
        if has_client is True:
            query = query.where(DiscordMember.client_id != None)
        elif has_client is False:
            query = query.where(DiscordMember.client_id == None)

        query = query.order_by(DiscordMember.username).limit(limit).offset(offset)

        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_member_stats(self, guild_id: str) -> Dict[str, int]:
        """Get member statistics for a guild."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return {
                "total": 0, "in_guild": 0, "vip": 0, "staff": 0,
                "bots": 0, "linked_to_client": 0, "unlinked": 0,
            }

        gid = guild.id

        total = (await self.db.execute(
            select(func.count(DiscordMember.id)).where(DiscordMember.guild_id == gid)
        )).scalar() or 0

        in_guild = (await self.db.execute(
            select(func.count(DiscordMember.id)).where(
                and_(DiscordMember.guild_id == gid, DiscordMember.is_in_guild == True)
            )
        )).scalar() or 0

        vip = (await self.db.execute(
            select(func.count(DiscordMember.id)).where(
                and_(DiscordMember.guild_id == gid, DiscordMember.is_vip == True, DiscordMember.is_in_guild == True)
            )
        )).scalar() or 0

        staff = (await self.db.execute(
            select(func.count(DiscordMember.id)).where(
                and_(DiscordMember.guild_id == gid, DiscordMember.is_staff == True, DiscordMember.is_in_guild == True)
            )
        )).scalar() or 0

        bots = (await self.db.execute(
            select(func.count(DiscordMember.id)).where(
                and_(DiscordMember.guild_id == gid, DiscordMember.is_bot == True)
            )
        )).scalar() or 0

        linked = (await self.db.execute(
            select(func.count(DiscordMember.id)).where(
                and_(DiscordMember.guild_id == gid, DiscordMember.client_id != None)
            )
        )).scalar() or 0

        return {
            "total": total,
            "in_guild": in_guild,
            "vip": vip,
            "staff": staff,
            "bots": bots,
            "linked_to_client": linked,
            "unlinked": total - linked,
        }

    async def link_member_to_client(
        self, guild_id: str, member_id: str, client_id: str
    ) -> Optional[DiscordMember]:
        """Link a member to an existing client."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return None

        result = await self.db.execute(
            select(DiscordMember).where(
                and_(
                    DiscordMember.guild_id == guild.id,
                    DiscordMember.id == UUID(member_id),
                )
            )
        )
        member = result.scalar_one_or_none()
        if not member:
            return None

        member.client_id = UUID(client_id)
        await self.db.commit()
        await self.db.refresh(member)
        return member

    async def create_client_for_member(
        self, guild_id: str, member_id: str
    ) -> Optional[Dict[str, str]]:
        """Create a new client from a Discord member."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return None

        result = await self.db.execute(
            select(DiscordMember).where(
                and_(
                    DiscordMember.guild_id == guild.id,
                    DiscordMember.id == UUID(member_id),
                )
            )
        )
        member = result.scalar_one_or_none()
        if not member:
            return None

        # Check if already linked
        if member.client_id:
            return {"client_id": str(member.client_id), "client_name": "Already linked"}

        # Check if client with same discord_id exists
        existing = await self.db.execute(
            select(Client).where(Client.discord_id == member.discord_id).limit(1)
        )
        existing_client = existing.scalar_one_or_none()

        if existing_client:
            member.client_id = existing_client.id
            await self.db.commit()
            return {"client_id": str(existing_client.id), "client_name": existing_client.name}

        # Create new client
        client = Client(
            id=uuid4(),
            name=member.display_name or member.username,
            discord_id=member.discord_id,
            discord_username=member.username,
            discord_avatar=member.avatar,
            status="active",
            tags={"auto_created": True, "source": "manual_create_from_member"},
        )
        self.db.add(client)
        member.client_id = client.id
        await self.db.commit()

        return {"client_id": str(client.id), "client_name": client.name}

    # ==================== Channels ====================

    async def get_guild_channels(
        self,
        guild_id: str,
        channel_type: Optional[str] = None,
        is_ticket: Optional[bool] = None,
    ) -> List[DiscordChannel]:
        """Get all channels for a guild."""
        guild = await self.get_guild(guild_id)
        if not guild:
            return []

        query = (
            select(DiscordChannel)
            .where(DiscordChannel.guild_id == guild.id)
        )

        if channel_type:
            query = query.where(DiscordChannel.channel_type == channel_type)
        if is_ticket is not None:
            query = query.where(DiscordChannel.is_ticket_channel == is_ticket)

        query = query.order_by(DiscordChannel.position)

        result = await self.db.execute(query)
        return result.scalars().all()

    # ==================== Ticket Operations ====================

    async def get_ticket_with_messages(
        self,
        ticket_id: UUID
    ) -> Optional[Dict[str, Any]]:
        """Get ticket with all its messages."""
        # Get ticket
        result = await self.db.execute(
            select(DiscordTicket).where(DiscordTicket.id == ticket_id)
        )
        ticket = result.scalar_one_or_none()
        if not ticket:
            return None

        # Get messages
        result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(TicketMessage.sent_at)
        )
        messages = result.scalars().all()

        # Get client if linked
        client = None
        if ticket.client_id:
            result = await self.db.execute(
                select(Client).where(Client.id == ticket.client_id)
            )
            client = result.scalar_one_or_none()

        return {
            "ticket": ticket,
            "messages": messages,
            "client": client,
            "messages_count": len(messages),
        }

    async def get_ticket_messages(
        self,
        ticket_id: UUID,
        limit: int = 100,
        offset: int = 0,
        order: str = "asc"
    ) -> List[TicketMessage]:
        """Get messages for a ticket with pagination."""
        order_by = TicketMessage.sent_at.asc() if order == "asc" else TicketMessage.sent_at.desc()

        result = await self.db.execute(
            select(TicketMessage)
            .where(TicketMessage.ticket_id == ticket_id)
            .order_by(order_by)
            .limit(limit)
            .offset(offset)
        )
        return result.scalars().all()

    async def link_ticket_to_client(
        self,
        ticket_id: UUID,
        client_id: UUID
    ) -> Optional[DiscordTicket]:
        """Link a ticket to a client."""
        result = await self.db.execute(
            select(DiscordTicket).where(DiscordTicket.id == ticket_id)
        )
        ticket = result.scalar_one_or_none()
        if not ticket:
            return None

        ticket.client_id = client_id
        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    async def auto_link_tickets_to_clients(self) -> Dict[str, int]:
        """
        Auto-link tickets to clients based on Discord ID matching.

        Returns:
            Dict with counts of linked tickets
        """
        linked_count = 0

        # Get unlinked tickets with creator Discord ID
        result = await self.db.execute(
            select(DiscordTicket)
            .where(and_(
                DiscordTicket.client_id == None,
                DiscordTicket.creator_discord_id != None
            ))
        )
        unlinked_tickets = result.scalars().all()

        for ticket in unlinked_tickets:
            # Try to find matching client
            result = await self.db.execute(
                select(Client).where(Client.discord_id == ticket.creator_discord_id)
            )
            client = result.scalar_one_or_none()

            if client:
                ticket.client_id = client.id
                linked_count += 1

        if linked_count > 0:
            await self.db.commit()

        return {"linked": linked_count, "total_unlinked": len(unlinked_tickets)}

    async def update_ticket_status(
        self,
        ticket_id: UUID,
        status: TicketStatus
    ) -> Optional[DiscordTicket]:
        """Update ticket status."""
        result = await self.db.execute(
            select(DiscordTicket).where(DiscordTicket.id == ticket_id)
        )
        ticket = result.scalar_one_or_none()
        if not ticket:
            return None

        ticket.status = status
        if status == TicketStatus.CLOSED:
            ticket.closed_at = datetime.utcnow()

        await self.db.commit()
        await self.db.refresh(ticket)
        return ticket

    # ==================== Statistics ====================

    async def get_overview_stats(self) -> Dict[str, Any]:
        """Get overview statistics for Discord integration."""
        # Total guilds
        guild_count = await self.db.execute(select(func.count(DiscordGuild.id)))
        total_guilds = guild_count.scalar() or 0

        # Total tickets
        ticket_count = await self.db.execute(select(func.count(DiscordTicket.id)))
        total_tickets = ticket_count.scalar() or 0

        # Open tickets
        open_count = await self.db.execute(
            select(func.count(DiscordTicket.id))
            .where(DiscordTicket.status == TicketStatus.OPEN)
        )
        open_tickets = open_count.scalar() or 0

        # Total messages
        message_count = await self.db.execute(select(func.count(TicketMessage.id)))
        total_messages = message_count.scalar() or 0

        # Tickets with summaries
        summary_count = await self.db.execute(
            select(func.count(DiscordTicket.id))
            .where(DiscordTicket.ai_summary != None)
        )
        tickets_with_summary = summary_count.scalar() or 0

        # Linked to clients
        linked_count = await self.db.execute(
            select(func.count(DiscordTicket.id))
            .where(DiscordTicket.client_id != None)
        )
        linked_tickets = linked_count.scalar() or 0

        # New: member/role/channel stats
        total_members = (await self.db.execute(
            select(func.count(DiscordMember.id))
        )).scalar() or 0

        vip_members = (await self.db.execute(
            select(func.count(DiscordMember.id))
            .where(and_(DiscordMember.is_vip == True, DiscordMember.is_in_guild == True))
        )).scalar() or 0

        total_roles = (await self.db.execute(
            select(func.count(DiscordRole.id))
        )).scalar() or 0

        total_channels = (await self.db.execute(
            select(func.count(DiscordChannel.id))
        )).scalar() or 0

        # Clients created via VIP
        clients_from_vip = (await self.db.execute(
            select(func.count(Client.id))
            .where(Client.tags.op('->>')('source') == 'vip_role_sync')
        )).scalar() or 0

        return {
            "total_guilds": total_guilds,
            "total_tickets": total_tickets,
            "open_tickets": open_tickets,
            "closed_tickets": total_tickets - open_tickets,
            "total_messages": total_messages,
            "tickets_with_summary": tickets_with_summary,
            "linked_tickets": linked_tickets,
            "unlinked_tickets": total_tickets - linked_tickets,
            "total_members": total_members,
            "vip_members": vip_members,
            "total_roles": total_roles,
            "total_channels": total_channels,
            "clients_from_vip": clients_from_vip,
        }

    # ==================== Bulk Import ====================

    async def import_vip_as_clients(self, guild_id: str) -> Dict[str, Any]:
        """Import all VIP members who aren't linked to clients as new clients."""
        # Get guild
        guild = await self.get_guild(guild_id)
        if not guild:
            return {"status": "error", "message": "Guild not found", "created": 0, "linked": 0, "skipped": 0}

        # Get all VIP members without a client
        result = await self.db.execute(
            select(DiscordMember).where(
                and_(
                    DiscordMember.guild_id == guild.id,
                    DiscordMember.is_vip == True,
                    DiscordMember.is_bot == False,
                    DiscordMember.is_in_guild == True,
                    DiscordMember.client_id == None,
                )
            )
        )
        vip_members = result.scalars().all()

        created = 0
        linked = 0
        skipped = 0

        for member in vip_members:
            # Try to find existing client by discord_id
            existing = await self.db.execute(
                select(Client).where(Client.discord_id == member.discord_id).limit(1)
            )
            client = existing.scalar_one_or_none()

            if client:
                # Link existing
                member.client_id = client.id
                client.discord_username = member.username
                linked += 1
                continue

            # Try by username
            existing = await self.db.execute(
                select(Client).where(Client.discord_username == member.username).limit(1)
            )
            client = existing.scalar_one_or_none()

            if client:
                member.client_id = client.id
                if not client.discord_id:
                    client.discord_id = member.discord_id
                linked += 1
                continue

            # Create new client
            client = Client(
                id=uuid4(),
                name=member.display_name or member.username,
                discord_id=member.discord_id,
                discord_username=member.username,
                discord_avatar=member.avatar,
                status="active",
                tags={"auto_created": True, "source": "vip_bulk_import"},
            )
            self.db.add(client)
            await self.db.flush()
            member.client_id = client.id
            created += 1

        await self.db.commit()

        total = created + linked + skipped
        return {
            "status": "success",
            "message": f"Imported {created} new clients, linked {linked} existing clients from {total} VIP members",
            "created": created,
            "linked": linked,
            "skipped": skipped,
            "total_processed": total,
        }
