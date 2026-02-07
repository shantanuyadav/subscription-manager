"""
Pydantic schemas for subscription management.
"""

from datetime import datetime, date
from decimal import Decimal
from typing import Optional, List
from uuid import UUID

from pydantic import BaseModel, Field, EmailStr, ConfigDict

from models.subscription import (
    ServiceType,
    SubscriptionStatus,
    PaymentMethod,
    PaymentStatus,
    TicketStatus,
    TicketPriority,
    FollowUpStatus,
)


# ============== Server Schemas ==============

class IPTVServerBase(BaseModel):
    """Base schema for IPTV Server."""
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    host: str = Field(..., min_length=1, max_length=255)
    port: int = Field(default=80, ge=1, le=65535)
    username: Optional[str] = None
    password: Optional[str] = None
    max_connections: int = Field(default=1, ge=1)
    is_active: bool = True
    monthly_price: Decimal = Field(default=0, ge=0)
    notes: Optional[str] = None


class IPTVServerCreate(IPTVServerBase):
    """Schema for creating IPTV Server."""
    pass


class IPTVServerUpdate(BaseModel):
    """Schema for updating IPTV Server."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    host: Optional[str] = Field(None, min_length=1, max_length=255)
    port: Optional[int] = Field(None, ge=1, le=65535)
    username: Optional[str] = None
    password: Optional[str] = None
    max_connections: Optional[int] = Field(None, ge=1)
    is_active: Optional[bool] = None
    monthly_price: Optional[Decimal] = Field(None, ge=0)
    notes: Optional[str] = None


class IPTVServerResponse(IPTVServerBase):
    """Response schema for IPTV Server."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    current_connections: int
    created_at: datetime
    updated_at: datetime


class PlexServerBase(BaseModel):
    """Base schema for Plex Server."""
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    server_url: str = Field(..., min_length=1, max_length=500)
    plex_token: Optional[str] = None
    max_users: int = Field(default=10, ge=1)
    is_active: bool = True
    monthly_price: Decimal = Field(default=0, ge=0)
    libraries: Optional[dict] = None
    notes: Optional[str] = None


class PlexServerCreate(PlexServerBase):
    """Schema for creating Plex Server."""
    pass


class PlexServerUpdate(BaseModel):
    """Schema for updating Plex Server."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    server_url: Optional[str] = Field(None, min_length=1, max_length=500)
    plex_token: Optional[str] = None
    max_users: Optional[int] = Field(None, ge=1)
    is_active: Optional[bool] = None
    monthly_price: Optional[Decimal] = Field(None, ge=0)
    libraries: Optional[dict] = None
    notes: Optional[str] = None


class PlexServerResponse(PlexServerBase):
    """Response schema for Plex Server."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    current_users: int
    is_online: Optional[bool] = None
    machine_id: Optional[str] = None
    friendly_name: Optional[str] = None
    plex_version: Optional[str] = None
    last_health_check: Optional[datetime] = None
    last_sync_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# ============== Client Schemas ==============

class ClientBase(BaseModel):
    """Base schema for Client."""
    name: str = Field(..., min_length=1, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    discord_id: Optional[str] = None
    discord_username: Optional[str] = None
    status: str = "active"
    tags: Optional[dict] = None
    notes: Optional[str] = None


class ClientCreate(ClientBase):
    """Schema for creating Client."""
    pass


class ClientUpdate(BaseModel):
    """Schema for updating Client."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    discord_username: Optional[str] = None
    status: Optional[str] = None
    tags: Optional[dict] = None
    notes: Optional[str] = None


class ClientResponse(ClientBase):
    """Response schema for Client."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    discord_discriminator: Optional[str] = None
    discord_avatar: Optional[str] = None
    total_spent: Decimal
    subscription_count: int
    user_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime


class ClientDetailResponse(ClientResponse):
    """Detailed response with relationships."""
    subscriptions: List["SubscriptionResponse"] = []
    payments: List["PaymentResponse"] = []
    follow_ups: List["FollowUpResponse"] = []


# ============== Subscription Schemas ==============

class SubscriptionBase(BaseModel):
    """Base schema for Subscription."""
    client_id: UUID
    service_type: ServiceType
    iptv_server_id: Optional[UUID] = None
    plex_server_id: Optional[UUID] = None
    start_date: date
    end_date: date
    price: Decimal = Field(..., ge=0)
    duration_months: int = Field(default=1, ge=1)
    auto_renew: bool = False
    username: Optional[str] = None
    password: Optional[str] = None
    plex_email: Optional[str] = None
    notes: Optional[str] = None


class SubscriptionCreate(SubscriptionBase):
    """Schema for creating Subscription."""
    status: SubscriptionStatus = SubscriptionStatus.PENDING


class SubscriptionUpdate(BaseModel):
    """Schema for updating Subscription."""
    iptv_server_id: Optional[UUID] = None
    plex_server_id: Optional[UUID] = None
    status: Optional[SubscriptionStatus] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    price: Optional[Decimal] = Field(None, ge=0)
    duration_months: Optional[int] = Field(None, ge=1)
    auto_renew: Optional[bool] = None
    username: Optional[str] = None
    password: Optional[str] = None
    plex_email: Optional[str] = None
    notes: Optional[str] = None


class SubscriptionResponse(SubscriptionBase):
    """Response schema for Subscription."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: SubscriptionStatus
    created_at: datetime
    updated_at: datetime


class SubscriptionDetailResponse(SubscriptionResponse):
    """Detailed response with relationships."""
    client: Optional[ClientResponse] = None
    iptv_server: Optional[IPTVServerResponse] = None
    plex_server: Optional[PlexServerResponse] = None
    payments: List["PaymentResponse"] = []


# ============== Payment Schemas ==============

class PaymentBase(BaseModel):
    """Base schema for Payment."""
    client_id: UUID
    subscription_id: Optional[UUID] = None
    amount: Decimal = Field(..., ge=0)
    payment_method: PaymentMethod
    payment_date: date
    transaction_id: Optional[str] = None
    reference_note: Optional[str] = None


class PaymentCreate(PaymentBase):
    """Schema for creating Payment."""
    status: PaymentStatus = PaymentStatus.PENDING


class PaymentUpdate(BaseModel):
    """Schema for updating Payment."""
    status: Optional[PaymentStatus] = None
    payment_date: Optional[date] = None
    transaction_id: Optional[str] = None
    reference_note: Optional[str] = None


class PaymentResponse(PaymentBase):
    """Response schema for Payment."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: PaymentStatus
    created_at: datetime
    updated_at: datetime


# ============== Discord Ticket Schemas ==============

class LinkedMemberResponse(BaseModel):
    """Brief member info for ticket responses."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    discord_id: str
    username: str
    display_name: Optional[str] = None
    avatar: Optional[str] = None
    is_vip: bool = False
    is_staff: bool = False


class DiscordTicketBase(BaseModel):
    """Base schema for Discord Ticket."""
    discord_ticket_id: str
    discord_channel_id: Optional[str] = None
    discord_guild_id: Optional[str] = None
    client_id: Optional[UUID] = None
    member_id: Optional[UUID] = None
    subject: str = Field(..., min_length=1, max_length=500)
    description: Optional[str] = None
    category: str = "general"
    priority: TicketPriority = TicketPriority.MEDIUM
    opened_at: datetime
    last_activity: datetime
    assigned_to: Optional[str] = None
    is_sales_opportunity: bool = False
    messages_count: int = 0
    ticket_metadata: Optional[dict] = None


class DiscordTicketCreate(DiscordTicketBase):
    """Schema for creating Discord Ticket."""
    status: TicketStatus = TicketStatus.OPEN


class DiscordTicketUpdate(BaseModel):
    """Schema for updating Discord Ticket."""
    client_id: Optional[UUID] = None
    member_id: Optional[UUID] = None
    subject: Optional[str] = Field(None, min_length=1, max_length=500)
    description: Optional[str] = None
    category: Optional[str] = None
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    closed_at: Optional[datetime] = None
    last_activity: Optional[datetime] = None
    assigned_to: Optional[str] = None
    is_sales_opportunity: Optional[bool] = None
    converted_to_sale: Optional[bool] = None
    needs_reply: Optional[bool] = None
    messages_count: Optional[int] = None
    ticket_metadata: Optional[dict] = None


class DiscordTicketResponse(DiscordTicketBase):
    """Response schema for Discord Ticket."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: TicketStatus
    closed_at: Optional[datetime] = None
    converted_to_sale: bool
    needs_reply: bool = False
    created_at: datetime
    updated_at: datetime


class DiscordTicketDetailResponse(DiscordTicketResponse):
    """Detailed response with client and member."""
    client: Optional[ClientResponse] = None
    member: Optional[LinkedMemberResponse] = None


class DiscordTicketImport(BaseModel):
    """Schema for importing tickets from Discord."""
    tickets: List[DiscordTicketCreate]


# ============== Follow-up Schemas ==============

class FollowUpBase(BaseModel):
    """Base schema for Follow-up."""
    client_id: Optional[UUID] = None
    reason: str = Field(..., min_length=1, max_length=500)
    notes: Optional[str] = None
    due_date: date
    ticket_id: Optional[UUID] = None


class FollowUpCreate(FollowUpBase):
    """Schema for creating Follow-up."""
    status: FollowUpStatus = FollowUpStatus.PENDING


class FollowUpUpdate(BaseModel):
    """Schema for updating Follow-up."""
    reason: Optional[str] = Field(None, min_length=1, max_length=500)
    notes: Optional[str] = None
    status: Optional[FollowUpStatus] = None
    due_date: Optional[date] = None
    completed_at: Optional[datetime] = None


class FollowUpResponse(FollowUpBase):
    """Response schema for Follow-up."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: FollowUpStatus
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class FollowUpDetailResponse(FollowUpResponse):
    """Detailed response with client."""
    client: Optional[ClientResponse] = None


# ============== Analytics Schemas ==============

class DailyStatResponse(BaseModel):
    """Response schema for Daily Stats."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    stat_date: date
    new_subscriptions: int
    renewed_subscriptions: int
    expired_subscriptions: int
    cancelled_subscriptions: int
    revenue: Decimal
    iptv_revenue: Decimal
    plex_revenue: Decimal
    tickets_opened: int
    tickets_closed: int
    sales_from_tickets: int
    new_clients: int


class DashboardStats(BaseModel):
    """Dashboard statistics summary."""
    total_clients: int
    active_subscriptions: int
    expiring_soon: int
    revenue_this_month: Decimal
    revenue_last_month: Decimal
    pending_follow_ups: int
    open_tickets: int
    iptv_subscribers: int
    plex_subscribers: int
    active_iptv_servers: int
    active_plex_servers: int


class RevenueByService(BaseModel):
    """Revenue breakdown by service."""
    iptv: Decimal
    plex: Decimal
    total: Decimal


class SubscriptionsByStatus(BaseModel):
    """Subscription counts by status."""
    active: int
    expired: int
    pending: int
    trial: int
    cancelled: int


# ============== Ticket Note Schemas ==============

class TicketNoteCreate(BaseModel):
    """Schema for creating a ticket note."""
    content: str
    is_pinned: bool = False


class TicketNoteUpdate(BaseModel):
    """Schema for updating a ticket note."""
    content: Optional[str] = None
    is_pinned: Optional[bool] = None


class TicketNoteResponse(BaseModel):
    """Response schema for a ticket note."""
    id: str
    ticket_id: str
    author_name: str
    content: str
    is_pinned: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Update forward references
ClientDetailResponse.model_rebuild()
SubscriptionDetailResponse.model_rebuild()
