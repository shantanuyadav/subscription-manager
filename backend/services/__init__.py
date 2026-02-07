"""Service layer for business logic."""

from .auth import (
    AuthService,
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    create_tokens,
    decode_token,
    verify_access_token,
    verify_refresh_token,
)
from .user import UserService
from .contact import ContactService, NewsletterService
from .plex_service import PlexService
from .ai_service import AIService, get_ai_service, summarize_ticket_and_save
from .search_service import SearchService, SearchResult
from .discord_service import DiscordService

__all__ = [
    # Auth
    "AuthService",
    "verify_password",
    "get_password_hash",
    "create_access_token",
    "create_refresh_token",
    "create_tokens",
    "decode_token",
    "verify_access_token",
    "verify_refresh_token",
    # User
    "UserService",
    # Contact
    "ContactService",
    "NewsletterService",
    # Plex
    "PlexService",
    # AI
    "AIService",
    "get_ai_service",
    "summarize_ticket_and_save",
    # Search
    "SearchService",
    "SearchResult",
    # Discord
    "DiscordService",
]
