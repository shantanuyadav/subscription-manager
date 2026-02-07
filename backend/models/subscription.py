"""
Subscription Management Models for IPTV and Plex Services.

This module contains models for:
- IPTV Servers
- Plex Servers
- Subscriptions (linking users to services)
- Payment tracking
- Discord tickets
- Client follow-ups
"""

from datetime import datetime, date
from decimal import Decimal
from enum import Enum
from typing import Optional, List
from uuid import UUID

from sqlalchemy import (
    String,
    Boolean,
    Text,
    Integer,
    Index,
    ForeignKey,
    Numeric,
    Date,
    Enum as SQLEnum,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base, TimestampMixin, UUIDMixin


class ServiceType(str, Enum):
    """Type of subscription service."""
    IPTV = "iptv"
    PLEX = "plex"


class SubscriptionStatus(str, Enum):
    """Status of a subscription."""
    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    PENDING = "pending"
    TRIAL = "trial"


class PaymentMethod(str, Enum):
    """Payment method used."""
    CASH = "cash"
    PAYPAL = "paypal"
    CREDIT_CARD = "credit_card"
    CRYPTO = "crypto"
    BANK_TRANSFER = "bank_transfer"
    VENMO = "venmo"
    CASHAPP = "cashapp"
    ZELLE = "zelle"
    OTHER = "other"


class PaymentStatus(str, Enum):
    """Status of a payment."""
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"
    REFUNDED = "refunded"
    PARTIAL = "partial"


class TicketStatus(str, Enum):
    """Status of a Discord ticket."""
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    WAITING = "waiting"
    RESOLVED = "resolved"
    CLOSED = "closed"


class TicketPriority(str, Enum):
    """Priority level of a ticket."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class FollowUpStatus(str, Enum):
    """Status of a client follow-up."""
    PENDING = "pending"
    CONTACTED = "contacted"
    RESPONDED = "responded"
    CONVERTED = "converted"
    NOT_INTERESTED = "not_interested"
    NO_RESPONSE = "no_response"


# ============== Server Models ==============

class IPTVServer(UUIDMixin, TimestampMixin, Base):
    """
    IPTV Server configuration.

    Stores details about available IPTV servers that can host subscriptions.
    """
    __tablename__ = "iptv_servers"

    __table_args__ = (
        Index("ix_iptv_servers_name", "name"),
        Index("ix_iptv_servers_active", "is_active"),
    )

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    host: Mapped[str] = mapped_column(String(255), nullable=False)
    port: Mapped[int] = mapped_column(Integer, default=80)
    username: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    max_connections: Mapped[int] = mapped_column(Integer, default=1)
    current_connections: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    monthly_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    subscriptions: Mapped[List["Subscription"]] = relationship(
        "Subscription",
        back_populates="iptv_server",
        foreign_keys="[Subscription.iptv_server_id]"
    )

    def __repr__(self) -> str:
        return f"<IPTVServer {self.name}>"


class PlexServer(UUIDMixin, TimestampMixin, Base):
    """
    Plex Server configuration.

    Stores details about available Plex servers that can host subscriptions.
    Includes Plex API integration fields for health monitoring and user management.
    """
    __tablename__ = "plex_servers"

    __table_args__ = (
        Index("ix_plex_servers_name", "name"),
        Index("ix_plex_servers_active", "is_active"),
        Index("ix_plex_servers_online", "is_online"),
    )

    # Basic info
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    server_url: Mapped[str] = mapped_column(String(500), nullable=False)

    # Authentication - supports token or username/password
    plex_token: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    plex_username: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Capacity management
    max_users: Mapped[int] = mapped_column(Integer, default=10)
    current_users: Mapped[int] = mapped_column(Integer, default=0)

    # Status
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_online: Mapped[Optional[bool]] = mapped_column(Boolean, default=None, nullable=True)

    # Pricing
    monthly_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)

    # Cached library info
    libraries: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    # Plex API detected info (auto-populated from Plex API)
    machine_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    friendly_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    plex_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    # Sync tracking
    last_health_check: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    last_sync_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # Notes
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    subscriptions: Mapped[List["Subscription"]] = relationship(
        "Subscription",
        back_populates="plex_server",
        foreign_keys="[Subscription.plex_server_id]"
    )

    def __repr__(self) -> str:
        return f"<PlexServer {self.name}>"


# ============== Client Model ==============

class Client(UUIDMixin, TimestampMixin, Base):
    """
    Client model for tracking customers.

    Can be linked to Discord users or standalone.
    """
    __tablename__ = "clients"

    __table_args__ = (
        Index("ix_clients_discord_id", "discord_id"),
        Index("ix_clients_email", "email"),
        Index("ix_clients_status", "status"),
    )

    # Discord integration
    discord_id: Mapped[Optional[str]] = mapped_column(String(50), unique=True, nullable=True)
    discord_username: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    discord_discriminator: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    discord_avatar: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Contact info
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)

    # Status and tracking
    status: Mapped[str] = mapped_column(
        String(50),
        default="active",
        nullable=False
    )
    tags: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Custom tags
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Lifetime stats
    total_spent: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    subscription_count: Mapped[int] = mapped_column(Integer, default=0)

    # Link to system user if they have an account
    user_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    subscriptions: Mapped[List["Subscription"]] = relationship(
        "Subscription",
        back_populates="client"
    )
    payments: Mapped[List["Payment"]] = relationship(
        "Payment",
        back_populates="client"
    )
    tickets: Mapped[List["DiscordTicket"]] = relationship(
        "DiscordTicket",
        back_populates="client"
    )
    follow_ups: Mapped[List["ClientFollowUp"]] = relationship(
        "ClientFollowUp",
        back_populates="client"
    )

    def __repr__(self) -> str:
        return f"<Client {self.name} ({self.discord_username or self.email})>"


# ============== Subscription Model ==============

class Subscription(UUIDMixin, TimestampMixin, Base):
    """
    Subscription linking clients to services.

    Tracks the subscription period, status, and associated server.
    """
    __tablename__ = "subscriptions"

    __table_args__ = (
        Index("ix_subscriptions_client", "client_id"),
        Index("ix_subscriptions_status", "status"),
        Index("ix_subscriptions_type", "service_type"),
        Index("ix_subscriptions_end_date", "end_date"),
        Index("ix_subscriptions_expiring", "status", "end_date"),
    )

    # Client link
    client_id: Mapped[UUID] = mapped_column(
        ForeignKey("clients.id", ondelete="CASCADE"),
        nullable=False
    )

    # Service type and server
    service_type: Mapped[ServiceType] = mapped_column(
        SQLEnum(ServiceType, values_callable=lambda x: [e.value for e in x]),
        nullable=False
    )
    iptv_server_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("iptv_servers.id", ondelete="SET NULL"),
        nullable=True
    )
    plex_server_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("plex_servers.id", ondelete="SET NULL"),
        nullable=True
    )

    # Subscription details
    status: Mapped[SubscriptionStatus] = mapped_column(
        SQLEnum(SubscriptionStatus, values_callable=lambda x: [e.value for e in x]),
        default=SubscriptionStatus.PENDING,
        nullable=False
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    auto_renew: Mapped[bool] = mapped_column(Boolean, default=False)

    # Credentials/access
    username: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    plex_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # For Plex invites

    # Pricing
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    duration_months: Mapped[int] = mapped_column(Integer, default=1)

    # Notes
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    client: Mapped["Client"] = relationship("Client", back_populates="subscriptions")
    iptv_server: Mapped[Optional["IPTVServer"]] = relationship(
        "IPTVServer",
        back_populates="subscriptions"
    )
    plex_server: Mapped[Optional["PlexServer"]] = relationship(
        "PlexServer",
        back_populates="subscriptions"
    )
    payments: Mapped[List["Payment"]] = relationship(
        "Payment",
        back_populates="subscription"
    )

    def __repr__(self) -> str:
        return f"<Subscription {self.service_type.value} - {self.status.value}>"

    @property
    def is_expiring_soon(self) -> bool:
        """Check if subscription expires within 7 days."""
        from datetime import date as d, timedelta
        return self.status == SubscriptionStatus.ACTIVE and self.end_date <= d.today() + timedelta(days=7)

    @property
    def days_remaining(self) -> int:
        """Days remaining in subscription."""
        from datetime import date as d
        return (self.end_date - d.today()).days


# ============== Payment Model ==============

class Payment(UUIDMixin, TimestampMixin, Base):
    """
    Payment record for subscriptions.

    Tracks all financial transactions.
    """
    __tablename__ = "payments"

    __table_args__ = (
        Index("ix_payments_client", "client_id"),
        Index("ix_payments_status", "status"),
        Index("ix_payments_method", "payment_method"),
        Index("ix_payments_date", "payment_date"),
    )

    client_id: Mapped[UUID] = mapped_column(
        ForeignKey("clients.id", ondelete="CASCADE"),
        nullable=False
    )
    subscription_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("subscriptions.id", ondelete="SET NULL"),
        nullable=True
    )

    # Payment details
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_method: Mapped[PaymentMethod] = mapped_column(
        SQLEnum(PaymentMethod, values_callable=lambda x: [e.value for e in x]),
        nullable=False
    )
    status: Mapped[PaymentStatus] = mapped_column(
        SQLEnum(PaymentStatus, values_callable=lambda x: [e.value for e in x]),
        default=PaymentStatus.PENDING,
        nullable=False
    )
    payment_date: Mapped[date] = mapped_column(Date, nullable=False)

    # Transaction reference
    transaction_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    reference_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    client: Mapped["Client"] = relationship("Client", back_populates="payments")
    subscription: Mapped[Optional["Subscription"]] = relationship(
        "Subscription",
        back_populates="payments"
    )

    def __repr__(self) -> str:
        return f"<Payment ${self.amount} - {self.status.value}>"


# ============== Discord Ticket Model ==============

class DiscordTicket(UUIDMixin, TimestampMixin, Base):
    """
    Discord ticket for support and sales tracking.

    Imported from Discord ticket system.
    """
    __tablename__ = "discord_tickets"

    __table_args__ = (
        Index("ix_discord_tickets_discord_id", "discord_ticket_id"),
        Index("ix_discord_tickets_status", "status"),
        Index("ix_discord_tickets_priority", "priority"),
        Index("ix_discord_tickets_client", "client_id"),
        Index("ix_discord_tickets_member", "member_id"),
        Index("ix_discord_tickets_category", "category"),
    )

    # Discord IDs
    discord_ticket_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    discord_channel_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    discord_guild_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    # Link to client
    client_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("clients.id", ondelete="SET NULL"),
        nullable=True
    )

    # Link to discord member
    member_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("discord_members.id", ondelete="SET NULL"),
        nullable=True
    )

    # Ticket details
    subject: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(String(100), default="general")

    # Status
    status: Mapped[TicketStatus] = mapped_column(
        SQLEnum(TicketStatus, values_callable=lambda x: [e.value for e in x]),
        default=TicketStatus.OPEN,
        nullable=False
    )
    priority: Mapped[TicketPriority] = mapped_column(
        SQLEnum(TicketPriority, values_callable=lambda x: [e.value for e in x]),
        default=TicketPriority.MEDIUM,
        nullable=False
    )

    # Timestamps
    opened_at: Mapped[datetime] = mapped_column(nullable=False)
    closed_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    last_activity: Mapped[datetime] = mapped_column(nullable=False)

    # Tracking
    assigned_to: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # Discord username
    is_sales_opportunity: Mapped[bool] = mapped_column(Boolean, default=False)
    converted_to_sale: Mapped[bool] = mapped_column(Boolean, default=False)
    needs_reply: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")

    # Extra data
    ticket_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    messages_count: Mapped[int] = mapped_column(Integer, default=0)

    # AI Summary
    ai_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    summary_generated_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # Creator info from Discord
    creator_discord_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    creator_username: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    creator_avatar: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Relationships
    client: Mapped[Optional["Client"]] = relationship("Client", back_populates="tickets")
    member: Mapped[Optional["DiscordMember"]] = relationship("DiscordMember", foreign_keys=[member_id])
    messages: Mapped[List["TicketMessage"]] = relationship(
        "TicketMessage",
        back_populates="ticket",
        cascade="all, delete-orphan",
        foreign_keys="[TicketMessage.ticket_id]"
    )
    notes: Mapped[List["TicketNote"]] = relationship(
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="TicketNote.created_at.desc()"
    )

    def __repr__(self) -> str:
        return f"<DiscordTicket {self.discord_ticket_id} - {self.status.value}>"


# ============== Follow-up Model ==============

class ClientFollowUp(UUIDMixin, TimestampMixin, Base):
    """
    Follow-up reminders for potential or existing clients.

    Helps track leads and prevent losing potential sales.
    """
    __tablename__ = "client_follow_ups"

    __table_args__ = (
        Index("ix_follow_ups_client", "client_id"),
        Index("ix_follow_ups_status", "status"),
        Index("ix_follow_ups_due_date", "due_date"),
        Index("ix_follow_ups_pending", "status", "due_date"),
    )

    client_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("clients.id", ondelete="CASCADE"),
        nullable=True
    )

    # Follow-up details
    reason: Mapped[str] = mapped_column(String(500), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[FollowUpStatus] = mapped_column(
        SQLEnum(FollowUpStatus, values_callable=lambda x: [e.value for e in x]),
        default=FollowUpStatus.PENDING,
        nullable=False
    )

    # Scheduling
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # Link to ticket if applicable
    ticket_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("discord_tickets.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    client: Mapped["Client"] = relationship("Client", back_populates="follow_ups")

    def __repr__(self) -> str:
        return f"<FollowUp {self.client_id} - {self.status.value}>"


# ============== Analytics/Stats Model ==============

class DailyStat(UUIDMixin, Base):
    """
    Daily statistics for tracking sales and activity.
    """
    __tablename__ = "daily_stats"

    __table_args__ = (
        Index("ix_daily_stats_date", "stat_date", unique=True),
    )

    stat_date: Mapped[date] = mapped_column(Date, unique=True, nullable=False)

    # Subscription stats
    new_subscriptions: Mapped[int] = mapped_column(Integer, default=0)
    renewed_subscriptions: Mapped[int] = mapped_column(Integer, default=0)
    expired_subscriptions: Mapped[int] = mapped_column(Integer, default=0)
    cancelled_subscriptions: Mapped[int] = mapped_column(Integer, default=0)

    # Revenue
    revenue: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    iptv_revenue: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)
    plex_revenue: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=0)

    # Tickets
    tickets_opened: Mapped[int] = mapped_column(Integer, default=0)
    tickets_closed: Mapped[int] = mapped_column(Integer, default=0)
    sales_from_tickets: Mapped[int] = mapped_column(Integer, default=0)

    # Clients
    new_clients: Mapped[int] = mapped_column(Integer, default=0)

    def __repr__(self) -> str:
        return f"<DailyStat {self.stat_date}>"


# ============== Ticket Note Model ==============

class TicketNote(UUIDMixin, TimestampMixin, Base):
    """Internal notes on tickets - NOT sent to Discord."""
    __tablename__ = "ticket_notes"

    ticket_id: Mapped[UUID] = mapped_column(ForeignKey("discord_tickets.id", ondelete="CASCADE"), nullable=False)
    author_name: Mapped[str] = mapped_column(String(100), nullable=False, default="Admin")
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationship
    ticket: Mapped["DiscordTicket"] = relationship(back_populates="notes")

    def __repr__(self) -> str:
        return f"<TicketNote {self.id} - ticket={self.ticket_id}>"
