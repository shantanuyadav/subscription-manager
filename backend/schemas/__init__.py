"""Pydantic schemas for request/response validation."""

from .base import (
    BaseSchema,
    TimestampSchema,
    UUIDSchema,
    PaginationParams,
    PaginatedResponse,
    MessageResponse,
    ErrorResponse,
)
from .user import (
    UserBase,
    UserCreate,
    UserUpdate,
    UserPasswordUpdate,
    UserResponse,
    UserListResponse,
    UserAdminUpdate,
)
from .auth import (
    LoginRequest,
    TokenResponse,
    TokenPayload,
    RefreshTokenRequest,
    AuthResponse,
    PasswordResetRequest,
    PasswordResetConfirm,
)
from .contact import (
    ContactSubmissionCreate,
    ContactSubmissionResponse,
    ContactSubmissionUpdate,
    ContactSubmissionListResponse,
    NewsletterSubscribeRequest,
    NewsletterUnsubscribeRequest,
    NewsletterSubscriberResponse,
    NewsletterSubscriberListResponse,
)
from .subscription import (
    # Server schemas
    IPTVServerCreate,
    IPTVServerUpdate,
    IPTVServerResponse,
    PlexServerCreate,
    PlexServerUpdate,
    PlexServerResponse,
    # Client schemas
    ClientCreate,
    ClientUpdate,
    ClientResponse,
    ClientDetailResponse,
    # Subscription schemas
    SubscriptionCreate,
    SubscriptionUpdate,
    SubscriptionResponse,
    SubscriptionDetailResponse,
    # Payment schemas
    PaymentCreate,
    PaymentUpdate,
    PaymentResponse,
    # Ticket schemas
    LinkedMemberResponse,
    DiscordTicketCreate,
    DiscordTicketUpdate,
    DiscordTicketResponse,
    DiscordTicketDetailResponse,
    DiscordTicketImport,
    # Ticket Note schemas
    TicketNoteCreate,
    TicketNoteUpdate,
    TicketNoteResponse,
    # Follow-up schemas
    FollowUpCreate,
    FollowUpUpdate,
    FollowUpResponse,
    FollowUpDetailResponse,
    # Analytics schemas
    DailyStatResponse,
    DashboardStats,
    RevenueByService,
    SubscriptionsByStatus,
)
from .plex import (
    # Connection
    PlexConnectionTestRequest,
    PlexConnectionTestResponse,
    # Server Info
    PlexServerInfoResponse,
    # Sessions
    PlexSessionResponse,
    PlexSessionListResponse,
    # Users
    PlexUserResponse,
    PlexUserListResponse,
    PlexUserImportRequest,
    PlexUserImportResponse,
    # Invitations
    PlexInviteUserRequest,
    PlexInviteUserResponse,
    PlexInvitationResponse,
    PlexInvitationListResponse,
    # Libraries
    PlexLibraryResponse,
    PlexLibraryListResponse,
    PlexLibrarySyncResponse,
    # Health
    PlexHealthCheckResponse,
    PlexHealthHistoryItem,
    PlexHealthHistoryResponse,
    # Remove User
    PlexRemoveUserRequest,
    PlexRemoveUserResponse,
    # Sync
    PlexSyncRequest,
    PlexSyncResponse,
    # Activity
    PlexActivityOverview,
)

__all__ = [
    # Base
    "BaseSchema",
    "TimestampSchema",
    "UUIDSchema",
    "PaginationParams",
    "PaginatedResponse",
    "MessageResponse",
    "ErrorResponse",
    # User
    "UserBase",
    "UserCreate",
    "UserUpdate",
    "UserPasswordUpdate",
    "UserResponse",
    "UserListResponse",
    "UserAdminUpdate",
    # Auth
    "LoginRequest",
    "TokenResponse",
    "TokenPayload",
    "RefreshTokenRequest",
    "AuthResponse",
    "PasswordResetRequest",
    "PasswordResetConfirm",
    # Contact
    "ContactSubmissionCreate",
    "ContactSubmissionResponse",
    "ContactSubmissionUpdate",
    "ContactSubmissionListResponse",
    "NewsletterSubscribeRequest",
    "NewsletterUnsubscribeRequest",
    "NewsletterSubscriberResponse",
    "NewsletterSubscriberListResponse",
    # Servers
    "IPTVServerCreate",
    "IPTVServerUpdate",
    "IPTVServerResponse",
    "PlexServerCreate",
    "PlexServerUpdate",
    "PlexServerResponse",
    # Clients
    "ClientCreate",
    "ClientUpdate",
    "ClientResponse",
    "ClientDetailResponse",
    # Subscriptions
    "SubscriptionCreate",
    "SubscriptionUpdate",
    "SubscriptionResponse",
    "SubscriptionDetailResponse",
    # Payments
    "PaymentCreate",
    "PaymentUpdate",
    "PaymentResponse",
    # Tickets
    "LinkedMemberResponse",
    "DiscordTicketCreate",
    "DiscordTicketUpdate",
    "DiscordTicketResponse",
    "DiscordTicketDetailResponse",
    "DiscordTicketImport",
    # Ticket Notes
    "TicketNoteCreate",
    "TicketNoteUpdate",
    "TicketNoteResponse",
    # Follow-ups
    "FollowUpCreate",
    "FollowUpUpdate",
    "FollowUpResponse",
    "FollowUpDetailResponse",
    # Analytics
    "DailyStatResponse",
    "DashboardStats",
    "RevenueByService",
    "SubscriptionsByStatus",
    # Plex Management
    "PlexConnectionTestRequest",
    "PlexConnectionTestResponse",
    "PlexServerInfoResponse",
    "PlexSessionResponse",
    "PlexSessionListResponse",
    "PlexUserResponse",
    "PlexUserListResponse",
    "PlexUserImportRequest",
    "PlexUserImportResponse",
    "PlexInviteUserRequest",
    "PlexInviteUserResponse",
    "PlexInvitationResponse",
    "PlexInvitationListResponse",
    "PlexLibraryResponse",
    "PlexLibraryListResponse",
    "PlexLibrarySyncResponse",
    "PlexHealthCheckResponse",
    "PlexHealthHistoryItem",
    "PlexHealthHistoryResponse",
    "PlexRemoveUserRequest",
    "PlexRemoveUserResponse",
    "PlexSyncRequest",
    "PlexSyncResponse",
    "PlexActivityOverview",
]
