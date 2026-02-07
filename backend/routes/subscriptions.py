"""
API routes for subscription management.
"""

from datetime import date, timedelta
from decimal import Decimal
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from dependencies import get_current_admin_user
from models import (
    User, Client, Subscription, Payment, IPTVServer, PlexServer,
    ServiceType, SubscriptionStatus, PaymentStatus,
)
from schemas import (
    SubscriptionCreate,
    SubscriptionUpdate,
    SubscriptionResponse,
    SubscriptionDetailResponse,
    MessageResponse,
)

router = APIRouter()


@router.get("", response_model=List[SubscriptionResponse])
async def list_subscriptions(
    status: Optional[SubscriptionStatus] = Query(None),
    service_type: Optional[ServiceType] = Query(None),
    client_id: Optional[UUID] = Query(None),
    expiring_within_days: Optional[int] = Query(None, description="Filter subscriptions expiring within N days"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all subscriptions with optional filtering."""
    query = select(Subscription)

    if status:
        query = query.where(Subscription.status == status)

    if service_type:
        query = query.where(Subscription.service_type == service_type)

    if client_id:
        query = query.where(Subscription.client_id == client_id)

    if expiring_within_days:
        future_date = date.today() + timedelta(days=expiring_within_days)
        query = query.where(
            and_(
                Subscription.status == SubscriptionStatus.ACTIVE,
                Subscription.end_date <= future_date,
                Subscription.end_date >= date.today(),
            )
        )

    query = query.order_by(Subscription.end_date.asc()).offset(offset).limit(limit)

    result = await db.execute(query)
    subscriptions = result.scalars().all()
    return subscriptions


@router.get("/expiring", response_model=List[SubscriptionDetailResponse])
async def list_expiring_subscriptions(
    days: int = Query(7, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List subscriptions expiring within specified days."""
    future_date = date.today() + timedelta(days=days)

    result = await db.execute(
        select(Subscription)
        .options(selectinload(Subscription.client))
        .where(
            and_(
                Subscription.status == SubscriptionStatus.ACTIVE,
                Subscription.end_date <= future_date,
                Subscription.end_date >= date.today(),
            )
        )
        .order_by(Subscription.end_date.asc())
    )
    subscriptions = result.scalars().all()
    return subscriptions


@router.get("/stats")
async def get_subscription_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get subscription statistics."""
    # Count by status
    status_counts = {}
    for s in SubscriptionStatus:
        result = await db.execute(
            select(func.count(Subscription.id)).where(Subscription.status == s)
        )
        status_counts[s.value] = result.scalar() or 0

    # Count by service type
    type_counts = {}
    for t in ServiceType:
        result = await db.execute(
            select(func.count(Subscription.id))
            .where(Subscription.service_type == t)
            .where(Subscription.status == SubscriptionStatus.ACTIVE)
        )
        type_counts[t.value] = result.scalar() or 0

    # Expiring soon (7 days)
    future_date = date.today() + timedelta(days=7)
    expiring_result = await db.execute(
        select(func.count(Subscription.id))
        .where(
            and_(
                Subscription.status == SubscriptionStatus.ACTIVE,
                Subscription.end_date <= future_date,
                Subscription.end_date >= date.today(),
            )
        )
    )
    expiring_soon = expiring_result.scalar() or 0

    return {
        "by_status": status_counts,
        "by_type": type_counts,
        "expiring_soon": expiring_soon,
        "total_active": status_counts.get("active", 0),
    }


@router.get("/{subscription_id}", response_model=SubscriptionDetailResponse)
async def get_subscription(
    subscription_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific subscription with details."""
    result = await db.execute(
        select(Subscription)
        .options(
            selectinload(Subscription.client),
            selectinload(Subscription.iptv_server),
            selectinload(Subscription.plex_server),
            selectinload(Subscription.payments),
        )
        .where(Subscription.id == subscription_id)
    )
    subscription = result.scalar_one_or_none()

    if not subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription not found"
        )

    return subscription


@router.post("", response_model=SubscriptionResponse, status_code=status.HTTP_201_CREATED)
async def create_subscription(
    subscription_data: SubscriptionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a new subscription."""
    # Verify client exists
    client_result = await db.execute(
        select(Client).where(Client.id == subscription_data.client_id)
    )
    client = client_result.scalar_one_or_none()
    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    # Verify server exists based on service type
    if subscription_data.service_type == ServiceType.IPTV:
        if not subscription_data.iptv_server_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="IPTV server is required for IPTV subscription"
            )
        server_result = await db.execute(
            select(IPTVServer).where(IPTVServer.id == subscription_data.iptv_server_id)
        )
        server = server_result.scalar_one_or_none()
        if not server:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="IPTV server not found"
            )
    elif subscription_data.service_type == ServiceType.PLEX:
        if not subscription_data.plex_server_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Plex server is required for Plex subscription"
            )
        server_result = await db.execute(
            select(PlexServer).where(PlexServer.id == subscription_data.plex_server_id)
        )
        server = server_result.scalar_one_or_none()
        if not server:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Plex server not found"
            )

    subscription = Subscription(**subscription_data.model_dump())
    db.add(subscription)

    # Update client subscription count
    client.subscription_count = (client.subscription_count or 0) + 1

    await db.flush()
    await db.refresh(subscription)
    return subscription


@router.patch("/{subscription_id}", response_model=SubscriptionResponse)
async def update_subscription(
    subscription_id: UUID,
    subscription_data: SubscriptionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a subscription."""
    result = await db.execute(
        select(Subscription).where(Subscription.id == subscription_id)
    )
    subscription = result.scalar_one_or_none()

    if not subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription not found"
        )

    update_data = subscription_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(subscription, field, value)

    await db.flush()
    await db.refresh(subscription)
    return subscription


@router.post("/{subscription_id}/renew", response_model=SubscriptionResponse)
async def renew_subscription(
    subscription_id: UUID,
    months: int = Query(1, ge=1, le=24),
    price: Optional[Decimal] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Renew a subscription for additional months."""
    result = await db.execute(
        select(Subscription).where(Subscription.id == subscription_id)
    )
    subscription = result.scalar_one_or_none()

    if not subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription not found"
        )

    # Calculate new end date
    if subscription.end_date < date.today():
        # If expired, start from today
        new_start = date.today()
    else:
        # If still active, extend from current end date
        new_start = subscription.end_date

    new_end = new_start + timedelta(days=months * 30)

    subscription.end_date = new_end
    subscription.status = SubscriptionStatus.ACTIVE
    subscription.duration_months = (subscription.duration_months or 0) + months

    if price is not None:
        subscription.price = price

    await db.flush()
    await db.refresh(subscription)
    return subscription


@router.post("/{subscription_id}/cancel", response_model=SubscriptionResponse)
async def cancel_subscription(
    subscription_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Cancel a subscription."""
    result = await db.execute(
        select(Subscription).where(Subscription.id == subscription_id)
    )
    subscription = result.scalar_one_or_none()

    if not subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription not found"
        )

    subscription.status = SubscriptionStatus.CANCELLED

    await db.flush()
    await db.refresh(subscription)
    return subscription


@router.delete("/{subscription_id}", response_model=MessageResponse)
async def delete_subscription(
    subscription_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a subscription."""
    result = await db.execute(
        select(Subscription).where(Subscription.id == subscription_id)
    )
    subscription = result.scalar_one_or_none()

    if not subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription not found"
        )

    await db.delete(subscription)
    return MessageResponse(message="Subscription deleted successfully")
