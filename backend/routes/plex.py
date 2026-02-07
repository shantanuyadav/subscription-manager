"""
Plex Management API Routes.

Provides endpoints for:
- Testing Plex server connections
- Managing Plex users (import, invite, remove)
- Monitoring active sessions
- Server health checks
- Library synchronization
"""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import User, PlexServer, PlexUser, PlexSession, PlexLibrary, PlexInvitation
from services import PlexService
from schemas import (
    PlexConnectionTestRequest,
    PlexConnectionTestResponse,
    PlexServerInfoResponse,
    PlexSessionResponse,
    PlexSessionListResponse,
    PlexUserResponse,
    PlexUserListResponse,
    PlexUserImportRequest,
    PlexUserImportResponse,
    PlexInviteUserRequest,
    PlexInviteUserResponse,
    PlexInvitationResponse,
    PlexInvitationListResponse,
    PlexLibraryResponse,
    PlexLibraryListResponse,
    PlexLibrarySyncResponse,
    PlexHealthCheckResponse,
    PlexHealthHistoryResponse,
    PlexRemoveUserRequest,
    PlexRemoveUserResponse,
    PlexSyncRequest,
    PlexSyncResponse,
    PlexActivityOverview,
    MessageResponse,
)

router = APIRouter(tags=["Plex Management"])


# Helper to get Plex service
def get_plex_service(db: AsyncSession = Depends(get_db)) -> PlexService:
    return PlexService(db)


# ==================== Connection Testing ====================

@router.post(
    "/test-connection",
    response_model=PlexConnectionTestResponse,
    summary="Test Plex Server Connection",
)
async def test_connection(
    request: PlexConnectionTestRequest,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Test connection to a Plex server using URL and token.

    Returns server info if connection is successful.
    """
    result = await plex_service.test_connection(request.server_url, request.token)
    return PlexConnectionTestResponse(**result.to_dict())


# ==================== Server Information ====================

@router.get(
    "/{server_id}/info",
    response_model=PlexServerInfoResponse,
    summary="Get Plex Server Info",
)
async def get_server_info(
    server_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Get detailed information about a Plex server.
    """
    info = await plex_service.get_server_info(server_id)
    if not info:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Server not found or unable to connect"
        )
    return PlexServerInfoResponse(**info.to_dict())


# ==================== Session Management ====================

@router.get(
    "/{server_id}/sessions",
    response_model=PlexSessionListResponse,
    summary="Get Active Sessions",
)
async def get_sessions(
    server_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Get all active streaming sessions on a Plex server.
    """
    sessions, error = await plex_service.get_active_sessions(server_id)
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )

    return PlexSessionListResponse(
        sessions=[PlexSessionResponse(**s) for s in sessions],
        total=len(sessions),
        server_id=server_id,
    )


# ==================== User Management ====================

@router.get(
    "/{server_id}/users",
    response_model=PlexUserListResponse,
    summary="Get Plex Users",
)
async def get_users(
    server_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get all users who have access to a Plex server (from database).
    """
    result = await db.execute(
        select(PlexUser)
        .where(
            PlexUser.plex_server_id == server_id,
            PlexUser.status != "removed",
        )
        .order_by(PlexUser.username)
    )
    users = result.scalars().all()

    return PlexUserListResponse(
        users=[PlexUserResponse.model_validate(u) for u in users],
        total=len(users),
    )


@router.post(
    "/{server_id}/users/import",
    response_model=PlexUserImportResponse,
    summary="Import Users from Plex",
)
async def import_users(
    server_id: UUID,
    request: PlexUserImportRequest,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Import users from a Plex server into the database.

    Optionally create Client records for imported users.
    """
    imported, updated, error = await plex_service.import_users(
        server_id,
        create_clients=request.create_clients,
    )

    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )

    return PlexUserImportResponse(
        imported=imported,
        updated=updated,
        message=f"Successfully imported {imported} new users and updated {updated} existing users",
    )


@router.post(
    "/{server_id}/users/invite",
    response_model=PlexInviteUserResponse,
    summary="Invite User to Plex",
)
async def invite_user(
    server_id: UUID,
    request: PlexInviteUserRequest,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Send an invitation to a user to access the Plex server.
    """
    success, message = await plex_service.invite_user(
        server_id,
        email=request.email,
        library_ids=request.library_ids,
        client_id=request.client_id,
    )

    return PlexInviteUserResponse(
        success=success,
        message=message,
    )


@router.delete(
    "/{server_id}/users/{plex_user_id}",
    response_model=PlexRemoveUserResponse,
    summary="Remove User from Plex",
)
async def remove_user(
    server_id: UUID,
    plex_user_id: str,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Remove a user's access from a Plex server.
    """
    success, message = await plex_service.remove_user(server_id, plex_user_id)

    return PlexRemoveUserResponse(
        success=success,
        message=message,
    )


# ==================== Invitations ====================

@router.get(
    "/{server_id}/invitations",
    response_model=PlexInvitationListResponse,
    summary="Get Plex Invitations",
)
async def get_invitations(
    server_id: UUID,
    status: Optional[str] = None,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Get all invitations for a Plex server.
    """
    invitations = await plex_service.get_invitations(server_id, status=status)

    return PlexInvitationListResponse(
        invitations=[PlexInvitationResponse(**inv) for inv in invitations],
        total=len(invitations),
    )


# ==================== Library Management ====================

@router.get(
    "/{server_id}/libraries",
    response_model=PlexLibraryListResponse,
    summary="Get Plex Libraries",
)
async def get_libraries(
    server_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get all libraries for a Plex server (from database).
    """
    result = await db.execute(
        select(PlexLibrary)
        .where(PlexLibrary.plex_server_id == server_id)
        .order_by(PlexLibrary.title)
    )
    libraries = result.scalars().all()

    return PlexLibraryListResponse(
        libraries=[PlexLibraryResponse.model_validate(lib) for lib in libraries],
        total=len(libraries),
    )


@router.post(
    "/{server_id}/libraries/sync",
    response_model=PlexLibrarySyncResponse,
    summary="Sync Libraries from Plex",
)
async def sync_libraries(
    server_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Sync library information from a Plex server.
    """
    libraries, error = await plex_service.sync_libraries(server_id)

    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )

    return PlexLibrarySyncResponse(
        synced=len(libraries),
        libraries=libraries,
        message=f"Successfully synced {len(libraries)} libraries",
    )


# ==================== Full Sync ====================

@router.post(
    "/{server_id}/sync",
    response_model=PlexSyncResponse,
    summary="Full Server Sync",
)
async def sync_server(
    server_id: UUID,
    request: PlexSyncRequest,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Perform a full sync of users and libraries from a Plex server.
    """
    users_imported = 0
    users_updated = 0
    libraries_synced = 0
    messages = []

    if request.sync_users:
        imported, updated, error = await plex_service.import_users(
            server_id,
            create_clients=request.create_clients,
        )
        if error:
            messages.append(f"User sync error: {error}")
        else:
            users_imported = imported
            users_updated = updated
            messages.append(f"Users: {imported} imported, {updated} updated")

    if request.sync_libraries:
        libraries, error = await plex_service.sync_libraries(server_id)
        if error:
            messages.append(f"Library sync error: {error}")
        else:
            libraries_synced = len(libraries)
            messages.append(f"Libraries: {libraries_synced} synced")

    return PlexSyncResponse(
        users_imported=users_imported,
        users_updated=users_updated,
        libraries_synced=libraries_synced,
        message="; ".join(messages) if messages else "Sync completed",
    )


# ==================== Health Monitoring ====================

@router.get(
    "/{server_id}/health",
    response_model=PlexHealthCheckResponse,
    summary="Check Server Health",
)
async def check_health(
    server_id: UUID,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Perform a health check on a Plex server.
    """
    health, error = await plex_service.health_check(server_id)

    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )

    return PlexHealthCheckResponse(**health)


@router.get(
    "/{server_id}/health/history",
    response_model=PlexHealthHistoryResponse,
    summary="Get Health History",
)
async def get_health_history(
    server_id: UUID,
    limit: int = 24,
    current_user: User = Depends(get_current_admin_user),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Get health check history for a Plex server.
    """
    history = await plex_service.get_health_history(server_id, limit=limit)

    return PlexHealthHistoryResponse(
        history=history,
        total=len(history),
        server_id=server_id,
    )


# ==================== Activity Overview ====================

@router.get(
    "/activity/overview",
    response_model=PlexActivityOverview,
    summary="Get Activity Overview",
)
async def get_activity_overview(
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
    plex_service: PlexService = Depends(get_plex_service),
):
    """
    Get an overview of Plex activity across all servers.
    """
    # Get all Plex servers
    result = await db.execute(select(PlexServer).where(PlexServer.is_active == True))
    servers = result.scalars().all()

    total_servers = len(servers)
    online_servers = sum(1 for s in servers if s.is_online)
    offline_servers = total_servers - online_servers

    # Get total sessions
    session_result = await db.execute(select(func.count(PlexSession.id)))
    total_sessions = session_result.scalar() or 0

    # Get total users
    user_result = await db.execute(
        select(func.count(PlexUser.id)).where(PlexUser.status == "active")
    )
    total_users = user_result.scalar() or 0

    # Get sessions by server
    sessions_by_server = []
    for server in servers:
        session_count_result = await db.execute(
            select(func.count(PlexSession.id))
            .where(PlexSession.plex_server_id == server.id)
        )
        session_count = session_count_result.scalar() or 0

        sessions_by_server.append({
            "server_id": str(server.id),
            "server_name": server.name,
            "friendly_name": server.friendly_name,
            "is_online": server.is_online,
            "active_sessions": session_count,
        })

    return PlexActivityOverview(
        total_servers=total_servers,
        online_servers=online_servers,
        offline_servers=offline_servers,
        total_sessions=total_sessions,
        total_users=total_users,
        sessions_by_server=sessions_by_server,
    )
