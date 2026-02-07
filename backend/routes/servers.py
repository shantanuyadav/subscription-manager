"""
API routes for IPTV and Plex server management.
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import User, IPTVServer, PlexServer
from schemas import (
    IPTVServerCreate,
    IPTVServerUpdate,
    IPTVServerResponse,
    PlexServerCreate,
    PlexServerUpdate,
    PlexServerResponse,
    MessageResponse,
)

router = APIRouter()


# ============== IPTV Server Routes ==============

@router.get("/iptv", response_model=List[IPTVServerResponse])
async def list_iptv_servers(
    active_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all IPTV servers."""
    query = select(IPTVServer)
    if active_only:
        query = query.where(IPTVServer.is_active == True)
    query = query.order_by(IPTVServer.name)

    result = await db.execute(query)
    servers = result.scalars().all()
    return servers


@router.get("/iptv/{server_id}", response_model=IPTVServerResponse)
async def get_iptv_server(
    server_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific IPTV server."""
    result = await db.execute(
        select(IPTVServer).where(IPTVServer.id == server_id)
    )
    server = result.scalar_one_or_none()

    if not server:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="IPTV server not found"
        )

    return server


@router.post("/iptv", response_model=IPTVServerResponse, status_code=status.HTTP_201_CREATED)
async def create_iptv_server(
    server_data: IPTVServerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a new IPTV server."""
    server = IPTVServer(**server_data.model_dump())
    db.add(server)
    await db.flush()
    await db.refresh(server)
    return server


@router.patch("/iptv/{server_id}", response_model=IPTVServerResponse)
async def update_iptv_server(
    server_id: UUID,
    server_data: IPTVServerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update an IPTV server."""
    result = await db.execute(
        select(IPTVServer).where(IPTVServer.id == server_id)
    )
    server = result.scalar_one_or_none()

    if not server:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="IPTV server not found"
        )

    update_data = server_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(server, field, value)

    await db.flush()
    await db.refresh(server)
    return server


@router.delete("/iptv/{server_id}", response_model=MessageResponse)
async def delete_iptv_server(
    server_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete an IPTV server."""
    result = await db.execute(
        select(IPTVServer).where(IPTVServer.id == server_id)
    )
    server = result.scalar_one_or_none()

    if not server:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="IPTV server not found"
        )

    await db.delete(server)
    return MessageResponse(message="IPTV server deleted successfully")


# ============== Plex Server Routes ==============

@router.get("/plex", response_model=List[PlexServerResponse])
async def list_plex_servers(
    active_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all Plex servers."""
    query = select(PlexServer)
    if active_only:
        query = query.where(PlexServer.is_active == True)
    query = query.order_by(PlexServer.name)

    result = await db.execute(query)
    servers = result.scalars().all()
    return servers


@router.get("/plex/{server_id}", response_model=PlexServerResponse)
async def get_plex_server(
    server_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific Plex server."""
    result = await db.execute(
        select(PlexServer).where(PlexServer.id == server_id)
    )
    server = result.scalar_one_or_none()

    if not server:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plex server not found"
        )

    return server


@router.post("/plex", response_model=PlexServerResponse, status_code=status.HTTP_201_CREATED)
async def create_plex_server(
    server_data: PlexServerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a new Plex server."""
    server = PlexServer(**server_data.model_dump())
    db.add(server)
    await db.flush()
    await db.refresh(server)
    return server


@router.patch("/plex/{server_id}", response_model=PlexServerResponse)
async def update_plex_server(
    server_id: UUID,
    server_data: PlexServerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a Plex server."""
    result = await db.execute(
        select(PlexServer).where(PlexServer.id == server_id)
    )
    server = result.scalar_one_or_none()

    if not server:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plex server not found"
        )

    update_data = server_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(server, field, value)

    await db.flush()
    await db.refresh(server)
    return server


@router.delete("/plex/{server_id}", response_model=MessageResponse)
async def delete_plex_server(
    server_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a Plex server."""
    result = await db.execute(
        select(PlexServer).where(PlexServer.id == server_id)
    )
    server = result.scalar_one_or_none()

    if not server:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plex server not found"
        )

    await db.delete(server)
    return MessageResponse(message="Plex server deleted successfully")
