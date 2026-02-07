"""SQLAlchemy models package."""

from .user import User
from .contact import (
    ContactSubmission,
    ContactStatus,
    NewsletterSubscriber,
    SubscriptionSource,
)
from .subscription import (
    # Enums
    ServiceType,
    SubscriptionStatus,
    PaymentMethod,
    PaymentStatus,
    TicketStatus,
    TicketPriority,
    FollowUpStatus,
    # Server models
    IPTVServer,
    PlexServer,
    # Core models
    Client,
    Subscription,
    Payment,
    DiscordTicket,
    ClientFollowUp,
    DailyStat,
    TicketNote,
)
from .plex import (
    # Enums
    PlexUserStatus,
    PlexInvitationStatus,
    # Models
    PlexUser,
    PlexSession,
    PlexLibrary,
    PlexServerHealth,
    PlexInvitation,
)
from .discord import (
    # Models
    DiscordGuild,
    TicketMessage,
    DiscordBotSettings,
    DiscordRole,
    DiscordMember,
    DiscordChannel,
)

__all__ = [
    # User
    "User",
    # Contact
    "ContactSubmission",
    "ContactStatus",
    "NewsletterSubscriber",
    "SubscriptionSource",
    # Subscription Enums
    "ServiceType",
    "SubscriptionStatus",
    "PaymentMethod",
    "PaymentStatus",
    "TicketStatus",
    "TicketPriority",
    "FollowUpStatus",
    # Servers
    "IPTVServer",
    "PlexServer",
    # Core
    "Client",
    "Subscription",
    "Payment",
    "DiscordTicket",
    "ClientFollowUp",
    "DailyStat",
    "TicketNote",
    # Plex Management Enums
    "PlexUserStatus",
    "PlexInvitationStatus",
    # Plex Management Models
    "PlexUser",
    "PlexSession",
    "PlexLibrary",
    "PlexServerHealth",
    "PlexInvitation",
    # Discord Integration Models
    "DiscordGuild",
    "TicketMessage",
    "DiscordBotSettings",
    "DiscordRole",
    "DiscordMember",
    "DiscordChannel",
]
