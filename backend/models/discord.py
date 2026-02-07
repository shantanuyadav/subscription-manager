"""
Discord Integration Models.

This module contains models for:
- DiscordGuild: Discord server configurations
- TicketMessage: Individual messages from Discord tickets
- DiscordBotSettings: Global bot configuration
- DiscordRole: Guild roles synced from Discord
- DiscordMember: Guild members synced from Discord
- DiscordChannel: Guild channels synced from Discord
"""

from datetime import datetime
from typing import Optional, List
from uuid import UUID

from sqlalchemy import (
    String,
    Boolean,
    Text,
    Integer,
    Index,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import TSVECTOR

from database import Base, TimestampMixin, UUIDMixin


class DiscordGuild(UUIDMixin, TimestampMixin, Base):
    """
    Discord Guild (Server) configuration.

    Stores settings for Discord servers where the bot operates.
    """
    __tablename__ = "discord_guilds"

    __table_args__ = (
        Index("ix_discord_guilds_guild_id", "guild_id", unique=True),
    )

    # Discord IDs
    guild_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    guild_name: Mapped[str] = mapped_column(String(255), nullable=False)
    guild_icon: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Bot settings
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    bot_joined_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # Ticket detection settings
    ticket_category_ids: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # List of category IDs
    ticket_channel_prefix: Mapped[str] = mapped_column(String(50), default="ticket-")

    # Staff roles for detection
    staff_role_ids: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # List of role IDs

    # Sync settings
    auto_sync_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    sync_on_close: Mapped[bool] = mapped_column(Boolean, default=True)
    last_sync_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # AI settings (Gemini API key stored per guild or use global)
    gemini_api_key: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    auto_summarize: Mapped[bool] = mapped_column(Boolean, default=True)

    # Stats
    total_tickets_synced: Mapped[int] = mapped_column(Integer, default=0)
    total_messages_synced: Mapped[int] = mapped_column(Integer, default=0)

    # Member sync settings
    member_sync_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    channel_sync_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    auto_create_clients_for_vip: Mapped[bool] = mapped_column(Boolean, default=True)

    # Member stats
    total_members: Mapped[int] = mapped_column(Integer, default=0)
    vip_members: Mapped[int] = mapped_column(Integer, default=0)

    # Sync timestamps
    last_member_sync_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    last_role_sync_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    last_channel_sync_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # Relationships
    messages: Mapped[List["TicketMessage"]] = relationship(
        "TicketMessage",
        back_populates="guild",
        cascade="all, delete-orphan"
    )
    roles: Mapped[List["DiscordRole"]] = relationship(
        "DiscordRole",
        back_populates="guild",
        cascade="all, delete-orphan"
    )
    members: Mapped[List["DiscordMember"]] = relationship(
        "DiscordMember",
        back_populates="guild",
        cascade="all, delete-orphan"
    )
    channels: Mapped[List["DiscordChannel"]] = relationship(
        "DiscordChannel",
        back_populates="guild",
        cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<DiscordGuild {self.guild_name} ({self.guild_id})>"


class TicketMessage(UUIDMixin, TimestampMixin, Base):
    """
    Individual message from a Discord ticket.

    Stores full message content with metadata for search and display.
    """
    __tablename__ = "ticket_messages"

    __table_args__ = (
        Index("ix_ticket_messages_ticket_id", "ticket_id"),
        Index("ix_ticket_messages_discord_message_id", "discord_message_id", unique=True),
        Index("ix_ticket_messages_author_discord_id", "author_discord_id"),
        Index("ix_ticket_messages_sent_at", "sent_at"),
        Index("ix_ticket_messages_is_staff", "is_staff"),
        Index("ix_ticket_messages_search", "search_vector", postgresql_using='gin'),
    )

    # Link to ticket
    ticket_id: Mapped[UUID] = mapped_column(
        ForeignKey("discord_tickets.id", ondelete="CASCADE"),
        nullable=False
    )

    # Relationships - ticket relationship defined here
    ticket: Mapped["DiscordTicket"] = relationship(
        "DiscordTicket",
        back_populates="messages",
        foreign_keys=[ticket_id]
    )

    # Link to guild
    guild_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("discord_guilds.id", ondelete="SET NULL"),
        nullable=True
    )

    # Discord IDs
    discord_message_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    discord_channel_id: Mapped[str] = mapped_column(String(50), nullable=False)

    # Author info
    author_discord_id: Mapped[str] = mapped_column(String(50), nullable=False)
    author_username: Mapped[str] = mapped_column(String(100), nullable=False)
    author_display_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    author_avatar: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_staff: Mapped[bool] = mapped_column(Boolean, default=False)
    is_bot: Mapped[bool] = mapped_column(Boolean, default=False)

    # Message content
    content: Mapped[str] = mapped_column(Text, nullable=False, default="")

    # Rich content
    attachments: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # List of attachment URLs
    embeds: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Discord embeds data
    reactions: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Emoji reactions
    mentions: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Mentioned users/roles

    # Message type and flags
    message_type: Mapped[str] = mapped_column(String(50), default="default")  # default, reply, system, etc.
    reply_to_message_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)

    # Timestamps
    sent_at: Mapped[datetime] = mapped_column(nullable=False)
    edited_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # Full-text search vector
    search_vector: Mapped[Optional[str]] = mapped_column(TSVECTOR, nullable=True)

    # Relationships
    guild: Mapped[Optional["DiscordGuild"]] = relationship(
        "DiscordGuild",
        back_populates="messages"
    )

    def __repr__(self) -> str:
        return f"<TicketMessage {self.discord_message_id} by {self.author_username}>"

    @property
    def has_attachments(self) -> bool:
        """Check if message has attachments."""
        return bool(self.attachments and len(self.attachments) > 0)

    @property
    def has_embeds(self) -> bool:
        """Check if message has embeds."""
        return bool(self.embeds and len(self.embeds) > 0)


class DiscordBotSettings(UUIDMixin, TimestampMixin, Base):
    """
    Global Discord bot settings.

    Singleton table for bot configuration.
    """
    __tablename__ = "discord_bot_settings"

    # Bot token (encrypted)
    bot_token: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Status
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    last_connected_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    connection_status: Mapped[str] = mapped_column(String(50), default="disconnected")

    # Global settings
    default_gemini_api_key: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    global_auto_sync: Mapped[bool] = mapped_column(Boolean, default=True)

    # Rate limiting
    sync_cooldown_seconds: Mapped[int] = mapped_column(Integer, default=60)
    max_messages_per_sync: Mapped[int] = mapped_column(Integer, default=1000)

    # Logging
    log_level: Mapped[str] = mapped_column(String(20), default="INFO")

    def __repr__(self) -> str:
        return f"<DiscordBotSettings enabled={self.is_enabled}>"


class DiscordRole(UUIDMixin, TimestampMixin, Base):
    """
    Discord Role synced from a guild.

    Stores role metadata and SubManager flags for VIP/staff designation.
    """
    __tablename__ = "discord_roles"

    __table_args__ = (
        Index("ix_discord_roles_guild_role", "guild_id", "role_id", unique=True),
        Index("ix_discord_roles_is_vip", "is_vip"),
    )

    guild_id: Mapped[UUID] = mapped_column(
        ForeignKey("discord_guilds.id", ondelete="CASCADE"),
        nullable=False
    )
    role_id: Mapped[str] = mapped_column(String(50), nullable=False)  # Discord snowflake
    role_name: Mapped[str] = mapped_column(String(255), nullable=False)
    color: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    is_hoisted: Mapped[bool] = mapped_column(Boolean, default=False)
    is_managed: Mapped[bool] = mapped_column(Boolean, default=False)
    is_mentionable: Mapped[bool] = mapped_column(Boolean, default=False)
    member_count: Mapped[int] = mapped_column(Integer, default=0)

    # SubManager flags (admin-configured)
    is_vip: Mapped[bool] = mapped_column(Boolean, default=False)
    is_staff: Mapped[bool] = mapped_column(Boolean, default=False)
    auto_create_client: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationships
    guild: Mapped["DiscordGuild"] = relationship(
        "DiscordGuild",
        back_populates="roles"
    )

    def __repr__(self) -> str:
        return f"<DiscordRole {self.role_name} ({self.role_id})>"


class DiscordMember(UUIDMixin, TimestampMixin, Base):
    """
    Discord Member synced from a guild.

    Stores member metadata, role associations, and client linkage.
    """
    __tablename__ = "discord_members"

    __table_args__ = (
        Index("ix_discord_members_guild_discord", "guild_id", "discord_id", unique=True),
        Index("ix_discord_members_is_vip", "is_vip"),
        Index("ix_discord_members_client", "client_id"),
        Index("ix_discord_members_discord_id", "discord_id"),
    )

    guild_id: Mapped[UUID] = mapped_column(
        ForeignKey("discord_guilds.id", ondelete="CASCADE"),
        nullable=False
    )
    discord_id: Mapped[str] = mapped_column(String(50), nullable=False)
    username: Mapped[str] = mapped_column(String(100), nullable=False)
    display_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    discriminator: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    avatar: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_bot: Mapped[bool] = mapped_column(Boolean, default=False)

    role_ids: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # List of role discord IDs

    is_vip: Mapped[bool] = mapped_column(Boolean, default=False)
    is_staff: Mapped[bool] = mapped_column(Boolean, default=False)

    joined_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    left_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    is_in_guild: Mapped[bool] = mapped_column(Boolean, default=True)

    client_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("clients.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    guild: Mapped["DiscordGuild"] = relationship(
        "DiscordGuild",
        back_populates="members"
    )
    client: Mapped[Optional["Client"]] = relationship("Client")

    def __repr__(self) -> str:
        return f"<DiscordMember {self.username} ({self.discord_id})>"


class DiscordChannel(UUIDMixin, TimestampMixin, Base):
    """
    Discord Channel synced from a guild.

    Stores channel metadata and monitoring/ticket flags.
    """
    __tablename__ = "discord_channels"

    __table_args__ = (
        Index("ix_discord_channels_guild_channel", "guild_id", "channel_id", unique=True),
        Index("ix_discord_channels_type", "channel_type"),
    )

    guild_id: Mapped[UUID] = mapped_column(
        ForeignKey("discord_guilds.id", ondelete="CASCADE"),
        nullable=False
    )
    channel_id: Mapped[str] = mapped_column(String(50), nullable=False)
    channel_name: Mapped[str] = mapped_column(String(255), nullable=False)
    channel_type: Mapped[str] = mapped_column(String(50), nullable=False)  # text, voice, category, forum, stage
    category_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    category_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    topic: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_nsfw: Mapped[bool] = mapped_column(Boolean, default=False)
    is_ticket_channel: Mapped[bool] = mapped_column(Boolean, default=False)
    is_monitored: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationships
    guild: Mapped["DiscordGuild"] = relationship(
        "DiscordGuild",
        back_populates="channels"
    )

    def __repr__(self) -> str:
        return f"<DiscordChannel {self.channel_name} ({self.channel_id})>"
