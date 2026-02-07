"""
Plex Management Schemas for API request/response validation.
"""

from datetime import datetime
from typing import Optional, List, Dict, Any
from uuid import UUID
from enum import Enum

from pydantic import BaseModel, Field, EmailStr

from .base import BaseSchema, TimestampSchema


# Enums for request validation
class PlexUserStatusEnum(str, Enum):
    ACTIVE = "active"
    PENDING_INVITE = "pending_invite"
    REMOVED = "removed"
    EXPIRED = "expired"


class PlexInvitationStatusEnum(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    EXPIRED = "expired"
    CANCELLED = "cancelled"
    FAILED = "failed"


# Connection Test Schemas
class PlexConnectionTestRequest(BaseModel):
    """Request to test Plex server connection."""
    server_url: str = Field(..., description="Plex server URL (e.g., http://192.168.1.100:32400)")
    token: str = Field(..., description="Plex authentication token")


class PlexConnectionTestResponse(BaseModel):
    """Response from Plex connection test."""
    success: bool
    message: str
    server_name: Optional[str] = None
    machine_id: Optional[str] = None
    plex_version: Optional[str] = None
    response_time_ms: Optional[int] = None


# Server Info Schemas
class PlexServerInfoResponse(BaseModel):
    """Detailed Plex server information."""
    name: str
    machine_id: str
    version: str
    platform: str
    platform_version: str
    owned: bool
    online: bool
    library_count: int
    active_sessions: int


# Session Schemas
class PlexSessionResponse(BaseModel):
    """Active Plex streaming session."""
    session_key: str
    username: str
    user_thumb: Optional[str] = None
    media_title: str
    media_type: str
    grandparent_title: Optional[str] = None  # Show name for episodes
    parent_title: Optional[str] = None  # Season name
    media_thumb: Optional[str] = None
    year: Optional[int] = None
    duration_ms: int = 0
    view_offset_ms: int = 0
    progress_percent: float = 0.0
    player_state: str = "playing"
    player_device: str
    player_platform: str
    player_product: str
    player_address: Optional[str] = None
    transcode_decision: str = "direct play"
    video_decision: Optional[str] = None
    audio_decision: Optional[str] = None
    transcode_hw_encoding: bool = False
    bandwidth_kbps: Optional[int] = None


class PlexSessionListResponse(BaseModel):
    """List of active sessions."""
    sessions: List[PlexSessionResponse]
    total: int
    server_id: UUID


# User Schemas
class PlexUserBase(BaseModel):
    """Base Plex user fields."""
    username: str
    email: Optional[str] = None
    thumb: Optional[str] = None
    is_home_user: bool = False
    is_admin: bool = False
    is_guest: bool = False


class PlexUserResponse(PlexUserBase, TimestampSchema):
    """Plex user response."""
    id: UUID
    plex_server_id: UUID
    plex_user_id: str
    shared_libraries: Optional[List[Dict[str, Any]]] = None
    last_seen: Optional[datetime] = None
    total_plays: int = 0
    status: str
    client_id: Optional[UUID] = None

    class Config:
        from_attributes = True


class PlexUserListResponse(BaseModel):
    """List of Plex users."""
    users: List[PlexUserResponse]
    total: int


class PlexUserImportRequest(BaseModel):
    """Request to import users from Plex."""
    create_clients: bool = Field(
        default=False,
        description="Create Client records for imported users"
    )


class PlexUserImportResponse(BaseModel):
    """Response from user import."""
    imported: int
    updated: int
    message: str


# Invitation Schemas
class PlexInviteUserRequest(BaseModel):
    """Request to invite a user to Plex."""
    email: EmailStr = Field(..., description="Email address to invite")
    library_ids: Optional[List[str]] = Field(
        default=None,
        description="Library section IDs to share (null = all libraries)"
    )
    client_id: Optional[UUID] = Field(
        default=None,
        description="Optional client ID to link the invitation"
    )


class PlexInviteUserResponse(BaseModel):
    """Response from user invitation."""
    success: bool
    message: str
    invitation_id: Optional[UUID] = None


class PlexInvitationResponse(TimestampSchema):
    """Plex invitation details."""
    id: UUID
    plex_server_id: UUID
    client_id: Optional[UUID] = None
    email: str
    shared_libraries: Optional[Dict[str, Any]] = None
    status: str
    invited_at: datetime
    accepted_at: Optional[datetime] = None
    expires_at: datetime
    error_message: Optional[str] = None

    class Config:
        from_attributes = True


class PlexInvitationListResponse(BaseModel):
    """List of Plex invitations."""
    invitations: List[PlexInvitationResponse]
    total: int


# Library Schemas
class PlexLibraryResponse(BaseModel):
    """Plex library information."""
    id: UUID
    plex_server_id: UUID
    library_key: str
    title: str
    library_type: str
    uuid: str
    item_count: int = 0
    last_scanned: Optional[datetime] = None
    synced_at: datetime

    class Config:
        from_attributes = True


class PlexLibraryListResponse(BaseModel):
    """List of Plex libraries."""
    libraries: List[PlexLibraryResponse]
    total: int


class PlexLibrarySyncResponse(BaseModel):
    """Response from library sync."""
    synced: int
    libraries: List[Dict[str, Any]]
    message: str


# Health Check Schemas
class PlexHealthCheckResponse(BaseModel):
    """Plex server health check result."""
    is_online: bool
    response_time_ms: Optional[int] = None
    plex_version: Optional[str] = None
    machine_id: Optional[str] = None
    friendly_name: Optional[str] = None
    active_sessions: int = 0
    error: Optional[str] = None
    checked_at: datetime


class PlexHealthHistoryItem(BaseModel):
    """Single health check history item."""
    id: UUID
    checked_at: datetime
    is_online: bool
    response_time_ms: Optional[int] = None
    plex_version: Optional[str] = None
    active_sessions: int = 0
    error_message: Optional[str] = None


class PlexHealthHistoryResponse(BaseModel):
    """Health check history response."""
    history: List[PlexHealthHistoryItem]
    total: int
    server_id: UUID


# Remove User Schema
class PlexRemoveUserRequest(BaseModel):
    """Request to remove a user from Plex server."""
    plex_user_id: str = Field(..., description="Plex user ID to remove")


class PlexRemoveUserResponse(BaseModel):
    """Response from user removal."""
    success: bool
    message: str


# Sync Request Schema
class PlexSyncRequest(BaseModel):
    """Request to sync server data."""
    sync_users: bool = Field(default=True, description="Sync users from Plex")
    sync_libraries: bool = Field(default=True, description="Sync libraries from Plex")
    create_clients: bool = Field(
        default=False,
        description="Create Client records for synced users"
    )


class PlexSyncResponse(BaseModel):
    """Response from server sync."""
    users_imported: int = 0
    users_updated: int = 0
    libraries_synced: int = 0
    message: str


# Activity Overview Schema (for dashboard)
class PlexActivityOverview(BaseModel):
    """Overview of Plex activity across all servers."""
    total_servers: int
    online_servers: int
    offline_servers: int
    total_sessions: int
    total_users: int
    sessions_by_server: List[Dict[str, Any]]
