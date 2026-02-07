"""
API routes for client management.
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from dependencies import get_current_admin_user
from models import User, Client, Subscription, Payment, ClientFollowUp
from schemas import (
    ClientCreate,
    ClientUpdate,
    ClientResponse,
    ClientDetailResponse,
    MessageResponse,
)

router = APIRouter()


@router.get("", response_model=List[ClientResponse])
async def list_clients(
    search: Optional[str] = Query(None, description="Search by name, email, or Discord username"),
    status: Optional[str] = Query(None, description="Filter by status"),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all clients with optional filtering."""
    query = select(Client)

    if search:
        search_filter = f"%{search}%"
        query = query.where(
            or_(
                Client.name.ilike(search_filter),
                Client.email.ilike(search_filter),
                Client.discord_username.ilike(search_filter),
            )
        )

    if status:
        query = query.where(Client.status == status)

    query = query.order_by(Client.created_at.desc()).offset(offset).limit(limit)

    result = await db.execute(query)
    clients = result.scalars().all()
    return clients


@router.get("/count")
async def count_clients(
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get total client count."""
    query = select(func.count(Client.id))
    if status:
        query = query.where(Client.status == status)

    result = await db.execute(query)
    count = result.scalar()
    return {"count": count}


@router.get("/{client_id}", response_model=ClientDetailResponse)
async def get_client(
    client_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific client with all related data."""
    result = await db.execute(
        select(Client)
        .options(
            selectinload(Client.subscriptions),
            selectinload(Client.payments),
            selectinload(Client.follow_ups),
        )
        .where(Client.id == client_id)
    )
    client = result.scalar_one_or_none()

    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    return client


@router.get("/discord/{discord_id}", response_model=ClientResponse)
async def get_client_by_discord(
    discord_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a client by Discord ID."""
    result = await db.execute(
        select(Client).where(Client.discord_id == discord_id)
    )
    client = result.scalar_one_or_none()

    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    return client


@router.post("", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
async def create_client(
    client_data: ClientCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a new client."""
    # Check if discord_id already exists
    if client_data.discord_id:
        existing = await db.execute(
            select(Client).where(Client.discord_id == client_data.discord_id)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Client with this Discord ID already exists"
            )

    client = Client(**client_data.model_dump())
    db.add(client)
    await db.flush()
    await db.refresh(client)
    return client


@router.patch("/{client_id}", response_model=ClientResponse)
async def update_client(
    client_id: UUID,
    client_data: ClientUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a client."""
    result = await db.execute(
        select(Client).where(Client.id == client_id)
    )
    client = result.scalar_one_or_none()

    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    update_data = client_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(client, field, value)

    await db.flush()
    await db.refresh(client)
    return client


@router.delete("/{client_id}", response_model=MessageResponse)
async def delete_client(
    client_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a client."""
    result = await db.execute(
        select(Client).where(Client.id == client_id)
    )
    client = result.scalar_one_or_none()

    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    await db.delete(client)
    return MessageResponse(message="Client deleted successfully")


@router.post("/{client_id}/update-stats", response_model=ClientResponse)
async def update_client_stats(
    client_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Recalculate and update client statistics."""
    result = await db.execute(
        select(Client).where(Client.id == client_id)
    )
    client = result.scalar_one_or_none()

    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    # Count subscriptions
    sub_result = await db.execute(
        select(func.count(Subscription.id)).where(Subscription.client_id == client_id)
    )
    client.subscription_count = sub_result.scalar() or 0

    # Sum payments
    payment_result = await db.execute(
        select(func.sum(Payment.amount))
        .where(Payment.client_id == client_id)
        .where(Payment.status == "completed")
    )
    client.total_spent = payment_result.scalar() or 0

    await db.flush()
    await db.refresh(client)
    return client
