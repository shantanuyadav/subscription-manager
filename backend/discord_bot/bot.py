"""
SubManager Discord Bot.

Main bot class for connecting to Discord and monitoring tickets.
Handles real-time events for tickets, members, roles, and channels.
"""

import asyncio
import logging
from datetime import datetime, date, timedelta
from typing import Optional, Callable, Awaitable, Dict, Any
from uuid import uuid4

import discord
from discord.ext import commands
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker

from config import settings
from models import DiscordGuild, DiscordTicket, DiscordBotSettings, TicketStatus, TicketPriority, ClientFollowUp, FollowUpStatus, Client
from .ticket_detector import TicketDetector
from .sync import TicketSyncService
from .guild_sync import GuildSyncService


# ==================== Smart Help Detection ====================

# Messages that don't need admin attention (casual/dismissive)
DISMISS_PATTERNS = [
    "thank", "thanks", "thx", "ty", "bye", "ok", "okay", "cool", "np",
    "no problem", "no worries", "all good", "got it", "perfect", "great",
    "no issues", "sorted", "fixed", "working", "works", "nvm", "never mind",
    "good", "fine", "nice", "awesome", "amazing", "love it", "cheers",
    "much appreciated", "appreciate it", "sweet", "dope", "bet", "aight",
    "alright", "sure", "yep", "yeah", "yes", "yea", "k", "kk", "lol",
    "haha", "lmao", "😂", "👍", "🙏", "❤️", "🔥", "✅", "💯",
    "have a good", "good night", "gn", "take care", "peace", "later",
    "cya", "see ya", "see you", "ttyl", "brb",
]


def message_needs_attention(content: str) -> bool:
    """
    Check if a customer message likely needs admin attention.

    Returns True for messages that look like help requests.
    Returns False for casual/dismissive messages like "thanks", "bye", etc.
    """
    content_lower = content.strip().lower()
    if not content_lower:
        return False

    # Very short messages (1-3 chars) - probably not help requests
    if len(content_lower) <= 3:
        return False

    # Check against dismiss patterns
    for pattern in DISMISS_PATTERNS:
        # Exact match or starts with pattern
        if content_lower == pattern:
            return False
        # Short message that starts with dismiss pattern
        if len(content_lower) < 40 and content_lower.startswith(pattern):
            return False

    # Any substantial message (>5 chars) from a customer likely needs attention
    return len(content_lower) > 5

logger = logging.getLogger(__name__)


class SubManagerBot(commands.Bot):
    """
    SubManager Discord Bot for ticket monitoring and sync.
    """

    def __init__(
        self,
        db_url: str,
        token: Optional[str] = None,
        guild_id: Optional[str] = None,
    ):
        """
        Initialize the bot.

        Args:
            db_url: Database connection URL
            token: Discord bot token (optional, can be set later)
            guild_id: Target guild ID (optional)
        """
        # Configure intents
        intents = discord.Intents.default()
        intents.message_content = True
        intents.guilds = True
        intents.members = True
        intents.messages = True

        super().__init__(
            command_prefix="!sm ",
            intents=intents,
            description="SubManager Bot for ticket sync"
        )

        self.token = token
        self.target_guild_id = guild_id
        self.db_url = db_url

        # Database setup
        self.engine = create_async_engine(db_url, echo=False)
        self.async_session = async_sessionmaker(
            self.engine,
            class_=AsyncSession,
            expire_on_commit=False
        )

        # Components - store per-guild detectors to avoid singleton issues
        self._guild_detectors: dict[str, TicketDetector] = {}
        self._default_detector = TicketDetector()

        # State
        self._is_ready = False
        self._on_ticket_sync: Optional[Callable[[DiscordTicket], Awaitable[None]]] = None
        self._on_ticket_close: Optional[Callable[[DiscordTicket], Awaitable[None]]] = None

    def _get_detector(self, guild_id: str) -> TicketDetector:
        """Get the ticket detector for a specific guild, or the default."""
        return self._guild_detectors.get(guild_id, self._default_detector)

    def set_on_ticket_sync(self, callback: Callable[[DiscordTicket], Awaitable[None]]) -> None:
        """Set callback for when a ticket is synced."""
        self._on_ticket_sync = callback

    def set_on_ticket_close(self, callback: Callable[[DiscordTicket], Awaitable[None]]) -> None:
        """Set callback for when a ticket is closed."""
        self._on_ticket_close = callback

    async def setup_hook(self) -> None:
        """Called when bot is starting up."""
        print("[Discord Bot] Setting up bot hooks...")
        logger.info("SubManager Bot starting up...")

    async def on_ready(self) -> None:
        """Called when bot is fully connected."""
        print(f"[Discord Bot] Logged in as {self.user} (ID: {self.user.id})")
        print(f"[Discord Bot] Connected to {len(self.guilds)} guild(s)")
        logger.info(f"Logged in as {self.user} (ID: {self.user.id})")
        self._is_ready = True

        # Update bot settings in database
        async with self.async_session() as db:
            result = await db.execute(select(DiscordBotSettings).limit(1))
            bot_settings = result.scalar_one_or_none()

            if bot_settings:
                bot_settings.connection_status = "connected"
                bot_settings.last_connected_at = datetime.utcnow()
                await db.commit()

        # Initialize guilds
        for guild in self.guilds:
            print(f"[Discord Bot] Initializing guild: {guild.name} ({guild.id})")
            guild_record = await self._init_guild(guild)

            # Auto-sync roles, members, channels on startup
            if guild_record and guild_record.member_sync_enabled:
                print(f"[Discord Bot] Starting full guild sync for {guild.name}...")
                asyncio.create_task(self._auto_guild_sync(guild, guild_record))

        print(f"[Discord Bot] Bot is ready! Connected to {len(self.guilds)} guild(s)")
        logger.info(f"Bot is ready! Connected to {len(self.guilds)} guild(s)")

    async def _auto_guild_sync(self, guild: discord.Guild, guild_record: DiscordGuild) -> None:
        """Run full guild sync in background after startup."""
        try:
            # Small delay to let everything settle
            await asyncio.sleep(2)

            async with self.async_session() as db:
                # Re-fetch guild_record in this session
                result = await db.execute(
                    select(DiscordGuild).where(DiscordGuild.guild_id == str(guild.id))
                )
                guild_record = result.scalar_one_or_none()
                if not guild_record:
                    return

                detector = self._get_detector(str(guild.id))
                sync_service = GuildSyncService(db)
                results = await sync_service.full_guild_sync(guild, guild_record, detector)
                print(f"[Discord Bot] Auto guild sync complete for {guild.name}: {results}")

        except Exception as e:
            print(f"[Discord Bot] Auto guild sync error for {guild.name}: {e}")
            import traceback
            traceback.print_exc()

    async def _init_guild(self, guild: discord.Guild) -> DiscordGuild:
        """Initialize or update guild record in database."""
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if not guild_record:
                guild_record = DiscordGuild(
                    id=uuid4(),
                    guild_id=str(guild.id),
                    guild_name=guild.name,
                    guild_icon=str(guild.icon.url) if guild.icon else None,
                    bot_joined_at=datetime.utcnow(),
                )
                db.add(guild_record)
            else:
                guild_record.guild_name = guild.name
                guild_record.guild_icon = str(guild.icon.url) if guild.icon else None

            await db.commit()
            await db.refresh(guild_record)

            # FIX: Create per-guild detector to avoid singleton overwrite
            detector = TicketDetector()
            if guild_record.ticket_category_ids:
                cat_ids = guild_record.ticket_category_ids
                if isinstance(cat_ids, list):
                    detector.custom_category_ids = set(cat_ids)
                elif isinstance(cat_ids, dict):
                    detector.custom_category_ids = set(cat_ids.values()) if cat_ids else set()
            if guild_record.ticket_channel_prefix:
                detector.custom_prefix = guild_record.ticket_channel_prefix
            if guild_record.staff_role_ids:
                role_ids = guild_record.staff_role_ids
                if isinstance(role_ids, list):
                    detector.set_staff_roles(role_ids)
                elif isinstance(role_ids, dict):
                    detector.set_staff_roles(list(role_ids.values())) if role_ids else None

            self._guild_detectors[str(guild.id)] = detector

            return guild_record

    # ==================== Guild Events ====================

    async def on_guild_join(self, guild: discord.Guild) -> None:
        """Called when bot joins a new guild."""
        print(f"[Discord Bot] Joined guild: {guild.name} ({guild.id})")
        logger.info(f"Joined guild: {guild.name} ({guild.id})")
        guild_record = await self._init_guild(guild)

        # Auto-sync the new guild
        if guild_record and guild_record.member_sync_enabled:
            asyncio.create_task(self._auto_guild_sync(guild, guild_record))

    # ==================== Channel Events ====================

    async def on_guild_channel_create(self, channel: discord.abc.GuildChannel) -> None:
        """Called when a channel is created - detect new tickets and sync channel."""
        if not isinstance(channel, (discord.TextChannel, discord.VoiceChannel, discord.CategoryChannel, discord.ForumChannel, discord.StageChannel)):
            return

        # Sync the new channel to DB
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(channel.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record and guild_record.channel_sync_enabled:
                detector = self._get_detector(str(channel.guild.id))
                sync_service = GuildSyncService(db)
                await sync_service.sync_channels(channel.guild, guild_record, detector)

            # Also handle ticket detection for text channels
            if isinstance(channel, discord.TextChannel):
                detector = self._get_detector(str(channel.guild.id))
                if detector.is_ticket_channel(channel):
                    print(f"[Discord Bot] New ticket channel detected: {channel.name}")
                    logger.info(f"New ticket channel detected: {channel.name}")

                    if guild_record and guild_record.auto_sync_enabled:
                        await asyncio.sleep(3)
                        ticket_sync = TicketSyncService(db, detector)
                        ticket = await ticket_sync.sync_ticket_channel(channel, guild_record)
                        if ticket and self._on_ticket_sync:
                            await self._on_ticket_sync(ticket)

    async def on_guild_channel_delete(self, channel: discord.abc.GuildChannel) -> None:
        """Called when a channel is deleted - detect ticket closure and remove channel."""
        async with self.async_session() as db:
            # Remove channel from DB
            from models.discord import DiscordChannel
            from sqlalchemy import and_
            result = await db.execute(
                select(DiscordChannel).where(
                    and_(
                        DiscordChannel.channel_id == str(channel.id),
                    )
                )
            )
            db_channel = result.scalar_one_or_none()
            if db_channel:
                await db.delete(db_channel)
                await db.commit()

            # Check if this was a tracked ticket
            if isinstance(channel, discord.TextChannel):
                result = await db.execute(
                    select(DiscordTicket).where(
                        DiscordTicket.discord_channel_id == str(channel.id)
                    )
                )
                ticket = result.scalar_one_or_none()

                if ticket:
                    print(f"[Discord Bot] Ticket channel deleted: {channel.name}")
                    logger.info(f"Ticket channel deleted: {channel.name}")
                    ticket.status = TicketStatus.CLOSED
                    ticket.closed_at = datetime.utcnow()
                    await db.commit()

                    if self._on_ticket_close:
                        await self._on_ticket_close(ticket)

    async def on_guild_channel_update(self, before: discord.abc.GuildChannel, after: discord.abc.GuildChannel) -> None:
        """Called when a channel is updated - sync changes."""
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(after.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record and guild_record.channel_sync_enabled:
                detector = self._get_detector(str(after.guild.id))
                sync_service = GuildSyncService(db)
                await sync_service.sync_channels(after.guild, guild_record, detector)

    # ==================== Role Events ====================

    async def on_guild_role_create(self, role: discord.Role) -> None:
        """Called when a role is created."""
        print(f"[Discord Bot] New role created: {role.name}")
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(role.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record:
                sync_service = GuildSyncService(db)
                await sync_service.sync_roles(role.guild, guild_record)

    async def on_guild_role_delete(self, role: discord.Role) -> None:
        """Called when a role is deleted."""
        print(f"[Discord Bot] Role deleted: {role.name}")
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(role.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record:
                sync_service = GuildSyncService(db)
                await sync_service.sync_roles(role.guild, guild_record)

    async def on_guild_role_update(self, before: discord.Role, after: discord.Role) -> None:
        """Called when a role is updated."""
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(after.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record:
                sync_service = GuildSyncService(db)
                await sync_service.sync_roles(after.guild, guild_record)

    # ==================== Member Events ====================

    async def on_member_join(self, member: discord.Member) -> None:
        """Called when a member joins - sync to database."""
        print(f"[Discord Bot] Member joined: {member.name}")
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(member.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record and guild_record.member_sync_enabled:
                sync_service = GuildSyncService(db)
                await sync_service.sync_single_member(member, guild_record)

    async def on_member_remove(self, member: discord.Member) -> None:
        """Called when a member leaves - mark as left in database."""
        print(f"[Discord Bot] Member left: {member.name}")
        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(member.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record and guild_record.member_sync_enabled:
                sync_service = GuildSyncService(db)
                await sync_service.handle_member_leave(member, guild_record)

    async def on_member_update(self, before: discord.Member, after: discord.Member) -> None:
        """
        Called when a member is updated - detect role changes.
        KEY event for VIP auto-client creation.
        """
        # Check if roles changed
        before_role_ids = [str(r.id) for r in before.roles]
        after_role_ids = [str(r.id) for r in after.roles]

        if set(before_role_ids) == set(after_role_ids):
            # No role change - could be nickname, avatar, etc.
            # Only sync if name/avatar changed
            if before.name != after.name or before.display_name != after.display_name:
                async with self.async_session() as db:
                    result = await db.execute(
                        select(DiscordGuild).where(DiscordGuild.guild_id == str(after.guild.id))
                    )
                    guild_record = result.scalar_one_or_none()
                    if guild_record and guild_record.member_sync_enabled:
                        sync_service = GuildSyncService(db)
                        await sync_service.sync_single_member(after, guild_record)
            return

        # Roles changed - this is the VIP detection path
        print(f"[Discord Bot] Member roles changed: {after.name} ({before_role_ids} -> {after_role_ids})")

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(after.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if guild_record and guild_record.member_sync_enabled:
                sync_service = GuildSyncService(db)
                client = await sync_service.handle_member_role_change(
                    after, guild_record, before_role_ids, after_role_ids
                )
                if client:
                    print(f"[Discord Bot] VIP auto-client created/linked for {after.name}")

    # ==================== Message Events ====================

    async def on_message(self, message: discord.Message) -> None:
        """Called when a message is sent - track ticket activity and smart needs_reply detection."""
        # Ignore DMs and bot messages
        if not message.guild or message.author.bot:
            return

        # Check if in a text channel
        if not isinstance(message.channel, discord.TextChannel):
            return

        detector = self._get_detector(str(message.guild.id))
        is_ticket_ch = detector.is_ticket_channel(message.channel)

        async with self.async_session() as db:
            # Get guild record
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(message.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            if not guild_record or not guild_record.auto_sync_enabled:
                return

            # Check if a ticket already exists for this channel
            result = await db.execute(
                select(DiscordTicket).where(
                    DiscordTicket.discord_channel_id == str(message.channel.id)
                )
            )
            ticket = result.scalar_one_or_none()

            # Auto-create ticket for any channel with customer messages
            if not is_ticket_ch and not ticket:
                # Only auto-create tickets for non-bot, non-staff users sending substantive messages
                if message.author.bot:
                    return

                is_staff = False
                if isinstance(message.author, discord.Member):
                    is_staff = detector.is_staff_member(message.author)

                if is_staff:
                    return

                # Check if message needs attention (substantive content)
                if not message_needs_attention(message.content or ""):
                    return

                # Auto-create ticket from this channel
                ticket = DiscordTicket(
                    id=uuid4(),
                    discord_ticket_id=str(message.channel.id),
                    discord_channel_id=str(message.channel.id),
                    discord_guild_id=str(message.guild.id),
                    subject=f"Channel: {message.channel.name}",
                    category="support",
                    status=TicketStatus.OPEN,
                    priority=TicketPriority.MEDIUM,
                    opened_at=datetime.utcnow(),
                    last_activity=datetime.utcnow(),
                    needs_reply=True,
                    creator_discord_id=str(message.author.id),
                    creator_username=message.author.name,
                    creator_avatar=str(message.author.display_avatar.url) if message.author.display_avatar else None,
                )
                db.add(ticket)
                await db.flush()
                logger.info(f"Auto-created ticket from channel: {message.channel.name}")

            sync_service = TicketSyncService(db, detector)

            if not ticket:
                # FIX: Create the ticket AND sync all messages including this one
                ticket = await sync_service.sync_ticket_channel(message.channel, guild_record)
                # sync_ticket_channel already commits, so we're done
            else:
                # FIX: Use public method and properly flush + commit
                msg_record = await sync_service.sync_single_message(message, ticket, guild_record)
                if msg_record:
                    await db.flush()
                    ticket.messages_count = (ticket.messages_count or 0) + 1
                    ticket.last_activity = datetime.utcnow()

                    # ===== Smart needs_reply detection =====
                    is_staff = False
                    if isinstance(message.author, discord.Member):
                        is_staff = detector.is_staff_member(message.author)

                    if is_staff:
                        # Staff replied → clear needs_reply flag
                        ticket.needs_reply = False
                    else:
                        # Customer message → check if it needs attention
                        if message_needs_attention(message.content or ""):
                            ticket.needs_reply = True

                            # Auto-schedule follow-up if ticket has a linked client
                            if ticket.client_id:
                                try:
                                    existing_fu = await db.execute(
                                        select(ClientFollowUp).where(
                                            and_(
                                                ClientFollowUp.ticket_id == ticket.id,
                                                ClientFollowUp.status == FollowUpStatus.PENDING,
                                            )
                                        )
                                    )
                                    if not existing_fu.scalar_one_or_none():
                                        followup = ClientFollowUp(
                                            id=uuid4(),
                                            client_id=ticket.client_id,
                                            ticket_id=ticket.id,
                                            reason="Customer needs help - auto-detected",
                                            notes=f"Auto-created: message from {message.author.name} in #{message.channel.name}",
                                            status=FollowUpStatus.PENDING,
                                            due_date=date.today() + timedelta(days=1),
                                        )
                                        db.add(followup)
                                except Exception as e:
                                    logger.warning(f"Failed to auto-create follow-up: {e}")

                await db.commit()

        # Process commands if any
        await self.process_commands(message)

    # ==================== Public Sync Methods (for API calls) ====================

    async def sync_guild_tickets(self, guild_id: str, force_full: bool = False) -> dict:
        """
        Manually sync all tickets in a guild.

        Args:
            guild_id: Discord guild ID
            force_full: Force full re-sync of all messages

        Returns:
            Sync summary
        """
        guild = self.get_guild(int(guild_id))
        if not guild:
            print(f"[Discord Bot] Guild {guild_id} not found in bot cache")
            return {"error": "Guild not found in bot cache", "synced": 0, "skipped": 0, "errors": 0}

        detector = self._get_detector(guild_id)

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
            )
            guild_record = result.scalar_one_or_none()

            sync_service = TicketSyncService(db, detector)
            summary = await sync_service.sync_all_tickets_in_guild(guild, guild_record)

            if guild_record:
                guild_record.last_sync_at = datetime.utcnow()
                guild_record.total_tickets_synced = summary.get("synced", 0)
                await db.commit()

            return summary

    async def sync_single_ticket(self, channel_id: str) -> Optional[DiscordTicket]:
        """
        Sync a single ticket channel.

        Args:
            channel_id: Discord channel ID

        Returns:
            Synced ticket or None
        """
        channel = self.get_channel(int(channel_id))
        if not channel or not isinstance(channel, discord.TextChannel):
            print(f"[Discord Bot] Channel {channel_id} not found or not a text channel")
            return None

        detector = self._get_detector(str(channel.guild.id))

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == str(channel.guild.id))
            )
            guild_record = result.scalar_one_or_none()

            sync_service = TicketSyncService(db, detector)
            return await sync_service.sync_ticket_channel(channel, guild_record, force_full_sync=True)

    async def sync_guild_roles(self, guild_id: str) -> Dict[str, Any]:
        """Sync all roles for a guild."""
        guild = self.get_guild(int(guild_id))
        if not guild:
            return {"error": "Guild not found in bot cache"}

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
            )
            guild_record = result.scalar_one_or_none()
            if not guild_record:
                return {"error": "Guild not in database"}

            sync_service = GuildSyncService(db)
            return await sync_service.sync_roles(guild, guild_record)

    async def sync_guild_members(self, guild_id: str) -> Dict[str, Any]:
        """Sync all members for a guild."""
        guild = self.get_guild(int(guild_id))
        if not guild:
            return {"error": "Guild not found in bot cache"}

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
            )
            guild_record = result.scalar_one_or_none()
            if not guild_record:
                return {"error": "Guild not in database"}

            sync_service = GuildSyncService(db)
            return await sync_service.sync_members(guild, guild_record)

    async def sync_guild_channels(self, guild_id: str) -> Dict[str, Any]:
        """Sync all channels for a guild."""
        guild = self.get_guild(int(guild_id))
        if not guild:
            return {"error": "Guild not found in bot cache"}

        detector = self._get_detector(guild_id)

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
            )
            guild_record = result.scalar_one_or_none()
            if not guild_record:
                return {"error": "Guild not in database"}

            sync_service = GuildSyncService(db)
            return await sync_service.sync_channels(guild, guild_record, detector)

    async def full_guild_sync(self, guild_id: str) -> Dict[str, Any]:
        """Full sync: roles + members + channels + tickets."""
        guild = self.get_guild(int(guild_id))
        if not guild:
            return {"error": "Guild not found in bot cache"}

        detector = self._get_detector(guild_id)

        async with self.async_session() as db:
            result = await db.execute(
                select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
            )
            guild_record = result.scalar_one_or_none()
            if not guild_record:
                return {"error": "Guild not in database"}

            sync_service = GuildSyncService(db)
            results = await sync_service.full_guild_sync(guild, guild_record, detector)

            # Also sync tickets
            ticket_sync = TicketSyncService(db, detector)
            try:
                ticket_results = await ticket_sync.sync_all_tickets_in_guild(guild, guild_record)
                results["tickets"] = ticket_results
                guild_record.last_sync_at = datetime.utcnow()
                await db.commit()
            except Exception as e:
                results["tickets"] = {"error": str(e)}

            return results

    async def send_message(self, channel_id: str, content: str) -> dict:
        """
        Send a message to a Discord channel.

        Args:
            channel_id: The Discord channel ID
            content: The message content to send

        Returns:
            Dict with sent message details
        """
        if not self._is_ready:
            raise RuntimeError("Bot is not ready")

        channel = self.get_channel(int(channel_id))
        if not channel:
            try:
                channel = await self.fetch_channel(int(channel_id))
            except Exception as e:
                raise ValueError(f"Channel {channel_id} not found: {e}")

        if not hasattr(channel, 'send'):
            raise ValueError(f"Cannot send messages to channel type: {type(channel).__name__}")

        msg = await channel.send(content)

        return {
            "id": str(msg.id),
            "content": msg.content,
            "author_id": str(msg.author.id),
            "author_username": str(msg.author),
            "author_display_name": msg.author.display_name,
            "author_avatar": str(msg.author.avatar.url) if msg.author.avatar else None,
            "created_at": msg.created_at.isoformat(),
            "channel_id": str(msg.channel.id),
        }

    async def start_bot(self) -> None:
        """Start the bot with the configured token."""
        if not self.token:
            raise ValueError("Bot token not set")

        print(f"[Discord Bot] Starting bot with token: {self.token[:20]}...")
        logger.info("Starting SubManager Bot...")
        try:
            await self.start(self.token)
        except Exception as e:
            print(f"[Discord Bot] Bot start error: {e}")
            import traceback
            traceback.print_exc()
            raise

    async def close(self) -> None:
        """Gracefully close the bot."""
        print("[Discord Bot] Shutting down...")
        logger.info("Shutting down SubManager Bot...")

        async with self.async_session() as db:
            result = await db.execute(select(DiscordBotSettings).limit(1))
            bot_settings = result.scalar_one_or_none()

            if bot_settings:
                bot_settings.connection_status = "disconnected"
                await db.commit()

        await super().close()


# Bot instance management
_bot_instance: Optional[SubManagerBot] = None
_bot_task: Optional[asyncio.Task] = None


async def get_bot() -> Optional[SubManagerBot]:
    """Get the current bot instance."""
    return _bot_instance


async def start_bot_instance(
    db_url: str,
    token: str,
    guild_id: Optional[str] = None
) -> SubManagerBot:
    """
    Start a new bot instance.

    Args:
        db_url: Database URL
        token: Discord bot token
        guild_id: Optional target guild ID

    Returns:
        The bot instance
    """
    global _bot_instance, _bot_task

    if _bot_instance:
        await stop_bot_instance()

    _bot_instance = SubManagerBot(db_url, token, guild_id)
    _bot_task = asyncio.create_task(_bot_instance.start_bot())

    # Wait for bot to be ready
    for _ in range(30):  # 30 second timeout
        if _bot_instance._is_ready:
            break
        await asyncio.sleep(1)

    return _bot_instance


async def stop_bot_instance() -> None:
    """Stop the current bot instance."""
    global _bot_instance, _bot_task

    if _bot_instance:
        await _bot_instance.close()
        _bot_instance = None

    if _bot_task:
        _bot_task.cancel()
        try:
            await _bot_task
        except asyncio.CancelledError:
            pass
        _bot_task = None
