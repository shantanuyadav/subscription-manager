"""
Ticket Synchronization Service.

Handles syncing Discord ticket channels to the database:
- Fetch all messages from a ticket channel
- Create/update ticket records
- Store message history
- Auto-link to clients
"""

import logging
from datetime import datetime
from typing import Optional, List, Dict, Any
from uuid import UUID, uuid4

import discord
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    DiscordTicket,
    TicketMessage,
    DiscordGuild,
    Client,
    TicketStatus,
)
from .ticket_detector import TicketDetector

logger = logging.getLogger(__name__)


def _strip_tz(dt: Optional[datetime]) -> Optional[datetime]:
    """Strip timezone info from datetime for naive TIMESTAMP columns."""
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.replace(tzinfo=None)
    return dt


class TicketSyncService:
    """
    Service for syncing Discord tickets to the database.
    """

    def __init__(self, db: AsyncSession, detector: TicketDetector):
        """
        Initialize sync service.

        Args:
            db: Database session
            detector: Ticket detector instance
        """
        self.db = db
        self.detector = detector

    async def sync_ticket_channel(
        self,
        channel: discord.TextChannel,
        guild_record: Optional[DiscordGuild] = None,
        force_full_sync: bool = False
    ) -> Optional[DiscordTicket]:
        """
        Sync a single ticket channel to the database.

        Args:
            channel: Discord text channel to sync
            guild_record: Guild database record (optional)
            force_full_sync: If True, re-sync all messages

        Returns:
            The synced DiscordTicket record, or None if not a ticket
        """
        if not self.detector.is_ticket_channel(channel):
            return None

        try:
            # Find or create ticket record
            ticket = await self._get_or_create_ticket(channel, guild_record)

            # Sync messages
            messages_synced = await self._sync_messages(channel, ticket, guild_record, force_full_sync)

            # Get actual total message count from DB
            count_result = await self.db.execute(
                select(func.count(TicketMessage.id)).where(
                    TicketMessage.ticket_id == ticket.id
                )
            )
            total_messages = count_result.scalar() or 0

            # Update ticket stats
            ticket.messages_count = total_messages
            ticket.last_activity = datetime.utcnow()

            # Check if closed
            if self.detector.is_ticket_closed(channel):
                ticket.status = TicketStatus.CLOSED
                ticket.closed_at = datetime.utcnow()

            await self.db.commit()
            await self.db.refresh(ticket)

            # Update guild stats
            if guild_record:
                guild_record.total_messages_synced += messages_synced
                await self.db.commit()

            print(f"[Discord Sync] Synced ticket {ticket.discord_ticket_id}: {messages_synced} new messages, {total_messages} total")
            logger.info(f"Synced ticket {ticket.discord_ticket_id} with {messages_synced} new messages ({total_messages} total)")
            return ticket

        except Exception as e:
            print(f"[Discord Sync] Error syncing ticket channel {channel.name}: {e}")
            import traceback
            traceback.print_exc()
            logger.error(f"Error syncing ticket channel {channel.name}: {e}", exc_info=True)
            try:
                await self.db.rollback()
            except Exception:
                pass
            return None

    async def _get_or_create_ticket(
        self,
        channel: discord.TextChannel,
        guild_record: Optional[DiscordGuild]
    ) -> DiscordTicket:
        """Get existing ticket or create new one."""
        ticket_id = self.detector.extract_ticket_number(channel)

        # Try to find existing ticket
        result = await self.db.execute(
            select(DiscordTicket).where(
                DiscordTicket.discord_channel_id == str(channel.id)
            )
        )
        ticket = result.scalar_one_or_none()

        if ticket:
            return ticket

        # Get first message to find creator
        creator_id = None
        creator_username = None
        creator_avatar = None
        opened_at = _strip_tz(channel.created_at)

        try:
            first_messages = [msg async for msg in channel.history(limit=1, oldest_first=True)]
            if first_messages:
                first_msg = first_messages[0]
                creator_id = str(first_msg.author.id)
                creator_username = first_msg.author.name
                creator_avatar = str(first_msg.author.display_avatar.url) if first_msg.author.display_avatar else None
        except Exception as e:
            logger.warning(f"Could not fetch first message for {channel.name}: {e}")

        # Try to auto-link to client
        client = await self._find_client_by_discord(creator_id, creator_username)

        # Create new ticket
        ticket = DiscordTicket(
            id=uuid4(),
            discord_ticket_id=ticket_id or str(channel.id),
            discord_channel_id=str(channel.id),
            discord_guild_id=str(channel.guild.id),
            subject=f"Ticket #{ticket_id or channel.name}",
            category=self.detector.get_ticket_category(channel),
            status=TicketStatus.CLOSED if self.detector.is_ticket_closed(channel) else TicketStatus.OPEN,
            opened_at=opened_at,
            last_activity=datetime.utcnow(),
            creator_discord_id=creator_id,
            creator_username=creator_username,
            creator_avatar=creator_avatar,
            client_id=client.id if client else None,
        )

        self.db.add(ticket)
        await self.db.flush()

        print(f"[Discord Sync] Created new ticket: {ticket.discord_ticket_id} (channel: {channel.name})")
        return ticket

    async def _sync_messages(
        self,
        channel: discord.TextChannel,
        ticket: DiscordTicket,
        guild_record: Optional[DiscordGuild],
        force_full_sync: bool
    ) -> int:
        """
        Sync messages from Discord channel to database.

        Returns:
            Count of newly synced messages
        """
        # Get last synced message if not forcing full sync
        last_message_id = None
        if not force_full_sync:
            result = await self.db.execute(
                select(TicketMessage)
                .where(TicketMessage.ticket_id == ticket.id)
                .order_by(TicketMessage.sent_at.desc())
                .limit(1)
            )
            last_msg = result.scalar_one_or_none()
            if last_msg:
                last_message_id = int(last_msg.discord_message_id)

        # Fetch messages from Discord
        messages_synced = 0
        try:
            # CRITICAL FIX: Use oldest_first=True so we process messages chronologically
            # When using 'after', we want messages AFTER the last synced one, oldest first
            history_kwargs = {
                "limit": None,
                "oldest_first": True,
            }
            if last_message_id:
                history_kwargs["after"] = discord.Object(id=last_message_id)

            async for message in channel.history(**history_kwargs):
                msg_record = await self.sync_single_message(message, ticket, guild_record)
                if msg_record:
                    messages_synced += 1

                # Flush every 50 messages to avoid huge pending state
                if messages_synced > 0 and messages_synced % 50 == 0:
                    await self.db.flush()
                    print(f"[Discord Sync] Progress: {messages_synced} messages synced for {channel.name}")

            # CRITICAL FIX: Flush all remaining pending messages
            if messages_synced > 0:
                await self.db.flush()

        except discord.Forbidden:
            print(f"[Discord Sync] No permission to read messages in {channel.name}")
            logger.warning(f"No permission to read messages in {channel.name}")
        except Exception as e:
            print(f"[Discord Sync] Error fetching messages from {channel.name}: {e}")
            import traceback
            traceback.print_exc()
            logger.error(f"Error fetching messages from {channel.name}: {e}", exc_info=True)

        return messages_synced

    async def sync_single_message(
        self,
        message: discord.Message,
        ticket: DiscordTicket,
        guild_record: Optional[DiscordGuild]
    ) -> Optional[TicketMessage]:
        """
        Sync a single Discord message to the database.

        This is a public method that can be called from bot.py.
        """
        # Check if message already exists
        result = await self.db.execute(
            select(TicketMessage).where(
                TicketMessage.discord_message_id == str(message.id)
            )
        )
        existing = result.scalar_one_or_none()
        if existing:
            return None  # Return None to indicate not newly synced

        # Determine if author is staff
        is_staff = False
        if isinstance(message.author, discord.Member):
            is_staff = self.detector.is_staff_member(message.author)

        # Extract attachments
        attachments = []
        for attachment in message.attachments:
            attachments.append({
                "id": str(attachment.id),
                "filename": attachment.filename,
                "url": attachment.url,
                "proxy_url": attachment.proxy_url,
                "size": attachment.size,
                "content_type": attachment.content_type,
            })

        # Extract embeds
        embeds = []
        for embed in message.embeds:
            embeds.append(embed.to_dict())

        # Extract reactions
        reactions = []
        for reaction in message.reactions:
            reactions.append({
                "emoji": str(reaction.emoji),
                "count": reaction.count,
            })

        # Extract mentions
        mentions = {
            "users": [str(u.id) for u in message.mentions],
            "roles": [str(r.id) for r in message.role_mentions],
            "channels": [str(c.id) for c in message.channel_mentions],
        }

        # Create message record
        msg_record = TicketMessage(
            id=uuid4(),
            ticket_id=ticket.id,
            guild_id=guild_record.id if guild_record else None,
            discord_message_id=str(message.id),
            discord_channel_id=str(message.channel.id),
            author_discord_id=str(message.author.id),
            author_username=message.author.name,
            author_display_name=message.author.display_name if hasattr(message.author, 'display_name') else None,
            author_avatar=str(message.author.display_avatar.url) if message.author.display_avatar else None,
            is_staff=is_staff,
            is_bot=message.author.bot,
            content=message.content or "",
            attachments=attachments if attachments else None,
            embeds=embeds if embeds else None,
            reactions=reactions if reactions else None,
            mentions=mentions,
            message_type=str(message.type.name),
            reply_to_message_id=str(message.reference.message_id) if message.reference else None,
            is_pinned=message.pinned,
            sent_at=_strip_tz(message.created_at),
            edited_at=_strip_tz(message.edited_at),
        )

        self.db.add(msg_record)
        return msg_record

    async def _find_client_by_discord(
        self,
        discord_id: Optional[str],
        username: Optional[str]
    ) -> Optional[Client]:
        """Try to find a client by Discord ID or username."""
        if not discord_id and not username:
            return None

        # Try by discord_id first
        if discord_id:
            result = await self.db.execute(
                select(Client).where(Client.discord_id == discord_id).limit(1)
            )
            client = result.scalar_one_or_none()
            if client:
                return client

        # Then try by discord_username
        if username:
            result = await self.db.execute(
                select(Client).where(Client.discord_username == username).limit(1)
            )
            client = result.scalar_one_or_none()
            if client:
                return client

        return None

    async def sync_all_tickets_in_guild(
        self,
        guild: discord.Guild,
        guild_record: Optional[DiscordGuild] = None
    ) -> Dict[str, Any]:
        """
        Sync all ticket channels in a guild.

        Returns:
            Summary dict with counts
        """
        synced = 0
        skipped = 0
        errors = 0
        total_messages = 0

        print(f"[Discord Sync] Starting full sync for guild: {guild.name} ({guild.id})")
        print(f"[Discord Sync] Found {len(guild.text_channels)} text channels to scan")

        for channel in guild.text_channels:
            if self.detector.is_ticket_channel(channel):
                print(f"[Discord Sync] Detected ticket channel: {channel.name}")
                try:
                    result = await self.sync_ticket_channel(channel, guild_record)
                    if result:
                        synced += 1
                        total_messages += result.messages_count or 0
                    else:
                        skipped += 1
                except Exception as e:
                    print(f"[Discord Sync] Error syncing {channel.name}: {e}")
                    logger.error(f"Error syncing {channel.name}: {e}", exc_info=True)
                    errors += 1
            else:
                pass  # Not a ticket channel

        summary = {
            "synced": synced,
            "skipped": skipped,
            "errors": errors,
            "total_messages": total_messages,
        }
        print(f"[Discord Sync] Guild sync complete: {summary}")
        return summary
