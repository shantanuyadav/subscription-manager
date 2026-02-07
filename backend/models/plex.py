"""
Plex Management Models for advanced Plex server features.

This module contains models for:
- Plex Users (imported from Plex servers)
- Plex Sessions (active streams)
- Plex Libraries (cached library info)
- Plex Server Health (health check history)
- Plex Invitations (pending share invitations)
"""

from datetime import datetime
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
    Float,
    JSON,
    DateTime,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base, TimestampMixin, UUIDMixin


class PlexUserStatus(str, Enum):
    """Status of a Plex user."""
    ACTIVE = "active"
    PENDING_INVITE = "pending_invite"
    REMOVED = "removed"
    EXPIRED = "expired"


class PlexInvitationStatus(str, Enum):
    """Status of a Plex invitation."""
    PENDING = "pending"
    ACCEPTED = "accepted"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    FAILED = "failed"


class PlexUser(UUIDMixin, TimestampMixin, Base):
    """
    Plex User imported from Plex servers.

    Tracks users who have access to Plex servers,
    can be linked to Client records for subscription management.
    """
    __tablename__ = "plex_users"

    __table_args__ = (
        Index("ix_plex_users_server", "plex_server_id"),
        Index("ix_plex_users_plex_id", "plex_user_id"),
        Index("ix_plex_users_username", "username"),
        Index("ix_plex_users_status", "status"),
        Index("ix_plex_users_client", "client_id"),
    )

    # Server link
    plex_server_id: Mapped[UUID] = mapped_column(
        ForeignKey("plex_servers.id", ondelete="CASCADE"),
        nullable=False
    )

    # Plex user info
    plex_user_id: Mapped[str] = mapped_column(String(50), nullable=False)
    username: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    thumb: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)  # Avatar URL

    # Access info
    is_home_user: Mapped[bool] = mapped_column(Boolean, default=False)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    is_guest: Mapped[bool] = mapped_column(Boolean, default=False)
    shared_libraries: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    # Activity tracking
    last_seen: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    total_plays: Mapped[int] = mapped_column(Integer, default=0)

    # Status
    status: Mapped[PlexUserStatus] = mapped_column(
        String(50),
        default=PlexUserStatus.ACTIVE.value,
        nullable=False
    )

    # Link to client for subscription management
    client_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("clients.id", ondelete="SET NULL"),
        nullable=True
    )

    def __repr__(self) -> str:
        return f"<PlexUser {self.username} on server {self.plex_server_id}>"


class PlexSession(UUIDMixin, Base):
    """
    Active Plex streaming session.

    Tracks real-time streaming activity on Plex servers.
    Records are updated/deleted as streams start/stop.
    """
    __tablename__ = "plex_sessions"

    __table_args__ = (
        Index("ix_plex_sessions_server", "plex_server_id"),
        Index("ix_plex_sessions_user", "plex_user_id"),
        Index("ix_plex_sessions_key", "session_key"),
        Index("ix_plex_sessions_state", "player_state"),
    )

    # Server link
    plex_server_id: Mapped[UUID] = mapped_column(
        ForeignKey("plex_servers.id", ondelete="CASCADE"),
        nullable=False
    )

    # Session identification
    session_key: Mapped[str] = mapped_column(String(50), nullable=False)

    # User info
    plex_user_id: Mapped[str] = mapped_column(String(50), nullable=False)
    username: Mapped[str] = mapped_column(String(255), nullable=False)
    user_thumb: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Media info
    media_title: Mapped[str] = mapped_column(String(500), nullable=False)
    media_type: Mapped[str] = mapped_column(String(50), nullable=False)  # movie, episode, track
    grandparent_title: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)  # Show name
    parent_title: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)  # Season name
    media_thumb: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Playback info
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    view_offset_ms: Mapped[int] = mapped_column(Integer, default=0)
    player_state: Mapped[str] = mapped_column(String(50), default="playing")  # playing, paused, buffering

    # Player/Device info
    player_device: Mapped[str] = mapped_column(String(255), nullable=False)
    player_platform: Mapped[str] = mapped_column(String(100), nullable=False)
    player_product: Mapped[str] = mapped_column(String(255), nullable=False)
    player_address: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # Client IP

    # Transcode info
    transcode_decision: Mapped[str] = mapped_column(String(50), default="direct play")
    video_decision: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    audio_decision: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    transcode_hw_encoding: Mapped[bool] = mapped_column(Boolean, default=False)

    # Bandwidth
    bandwidth_kbps: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Timestamps
    started_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    last_updated: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    def __repr__(self) -> str:
        return f"<PlexSession {self.username} watching {self.media_title}>"

    @property
    def progress_percent(self) -> float:
        """Calculate playback progress percentage."""
        if self.duration_ms <= 0:
            return 0.0
        return min(100.0, (self.view_offset_ms / self.duration_ms) * 100)


class PlexLibrary(UUIDMixin, Base):
    """
    Plex Library cached from server.

    Stores information about available libraries on Plex servers.
    """
    __tablename__ = "plex_libraries"

    __table_args__ = (
        Index("ix_plex_libraries_server", "plex_server_id"),
        Index("ix_plex_libraries_key", "library_key"),
        Index("ix_plex_libraries_type", "library_type"),
    )

    # Server link
    plex_server_id: Mapped[UUID] = mapped_column(
        ForeignKey("plex_servers.id", ondelete="CASCADE"),
        nullable=False
    )

    # Library info
    library_key: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    library_type: Mapped[str] = mapped_column(String(50), nullable=False)  # movie, show, artist, photo
    uuid: Mapped[str] = mapped_column(String(100), nullable=False)

    # Stats
    item_count: Mapped[int] = mapped_column(Integer, default=0)

    # Timestamps
    last_scanned: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    synced_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    def __repr__(self) -> str:
        return f"<PlexLibrary {self.title} ({self.library_type})>"


class PlexServerHealth(UUIDMixin, Base):
    """
    Plex Server health check record.

    Stores historical health check data for monitoring.
    """
    __tablename__ = "plex_server_health"

    __table_args__ = (
        Index("ix_plex_health_server", "plex_server_id"),
        Index("ix_plex_health_time", "checked_at"),
        Index("ix_plex_health_online", "is_online"),
    )

    # Server link
    plex_server_id: Mapped[UUID] = mapped_column(
        ForeignKey("plex_servers.id", ondelete="CASCADE"),
        nullable=False
    )

    # Check results
    checked_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    is_online: Mapped[bool] = mapped_column(Boolean, nullable=False)
    response_time_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Server info (if online)
    plex_version: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    machine_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    friendly_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Activity at check time
    active_sessions: Mapped[int] = mapped_column(Integer, default=0)

    # Error info (if offline)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    def __repr__(self) -> str:
        status = "online" if self.is_online else "offline"
        return f"<PlexServerHealth {self.plex_server_id} {status} at {self.checked_at}>"


class PlexInvitation(UUIDMixin, TimestampMixin, Base):
    """
    Plex server invitation tracking.

    Tracks pending and completed invitations to Plex servers.
    """
    __tablename__ = "plex_invitations"

    __table_args__ = (
        Index("ix_plex_invitations_server", "plex_server_id"),
        Index("ix_plex_invitations_email", "email"),
        Index("ix_plex_invitations_status", "status"),
        Index("ix_plex_invitations_client", "client_id"),
    )

    # Server link
    plex_server_id: Mapped[UUID] = mapped_column(
        ForeignKey("plex_servers.id", ondelete="CASCADE"),
        nullable=False
    )

    # Client link (optional)
    client_id: Mapped[Optional[UUID]] = mapped_column(
        ForeignKey("clients.id", ondelete="SET NULL"),
        nullable=True
    )

    # Invitation details
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    shared_libraries: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # Library IDs

    # Status
    status: Mapped[PlexInvitationStatus] = mapped_column(
        String(50),
        default=PlexInvitationStatus.PENDING.value,
        nullable=False
    )

    # Timestamps
    invited_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    accepted_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    # Error tracking
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    def __repr__(self) -> str:
        return f"<PlexInvitation {self.email} - {self.status}>"

    @property
    def is_expired(self) -> bool:
        """Check if invitation has expired."""
        return datetime.utcnow() > self.expires_at and self.status == PlexInvitationStatus.PENDING.value
