"""
API routes for client follow-up management.
"""

from datetime import datetime, date, timedelta
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from dependencies import get_current_admin_user
from models import User, Client, DiscordTicket, ClientFollowUp, FollowUpStatus
from schemas import (
    FollowUpCreate,
    FollowUpUpdate,
    FollowUpResponse,
    FollowUpDetailResponse,
    MessageResponse,
)

router = APIRouter()


@router.get("", response_model=List[FollowUpDetailResponse])
async def list_follow_ups(
    status: Optional[FollowUpStatus] = Query(None),
    client_id: Optional[UUID] = Query(None),
    overdue: Optional[bool] = Query(None, description="Filter overdue follow-ups"),
    due_within_days: Optional[int] = Query(None, description="Due within N days"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all follow-ups with optional filtering."""
    query = select(ClientFollowUp).options(selectinload(ClientFollowUp.client))

    if status:
        query = query.where(ClientFollowUp.status == status)

    if client_id:
        query = query.where(ClientFollowUp.client_id == client_id)

    if overdue:
        query = query.where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date < date.today(),
            )
        )

    if due_within_days:
        future_date = date.today() + timedelta(days=due_within_days)
        query = query.where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date <= future_date,
                ClientFollowUp.due_date >= date.today(),
            )
        )

    query = query.order_by(ClientFollowUp.due_date.asc()).offset(offset).limit(limit)

    result = await db.execute(query)
    follow_ups = result.scalars().all()
    return follow_ups


@router.get("/pending", response_model=List[FollowUpDetailResponse])
async def list_pending_follow_ups(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all pending follow-ups ordered by urgency."""
    result = await db.execute(
        select(ClientFollowUp)
        .options(selectinload(ClientFollowUp.client))
        .where(ClientFollowUp.status == FollowUpStatus.PENDING)
        .order_by(ClientFollowUp.due_date.asc())
    )
    follow_ups = result.scalars().all()
    return follow_ups


@router.get("/overdue", response_model=List[FollowUpDetailResponse])
async def list_overdue_follow_ups(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all overdue follow-ups."""
    result = await db.execute(
        select(ClientFollowUp)
        .options(selectinload(ClientFollowUp.client))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date < date.today(),
            )
        )
        .order_by(ClientFollowUp.due_date.asc())
    )
    follow_ups = result.scalars().all()
    return follow_ups


@router.get("/due-today", response_model=List[FollowUpDetailResponse])
async def list_due_today(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List follow-ups due today."""
    result = await db.execute(
        select(ClientFollowUp)
        .options(selectinload(ClientFollowUp.client))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date == date.today(),
            )
        )
        .order_by(ClientFollowUp.created_at.asc())
    )
    follow_ups = result.scalars().all()
    return follow_ups


@router.get("/stats")
async def get_follow_up_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get follow-up statistics."""
    # Count by status
    status_counts = {}
    for s in FollowUpStatus:
        result = await db.execute(
            select(func.count(ClientFollowUp.id)).where(ClientFollowUp.status == s)
        )
        status_counts[s.value] = result.scalar() or 0

    # Overdue count
    overdue_result = await db.execute(
        select(func.count(ClientFollowUp.id))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date < date.today(),
            )
        )
    )
    overdue = overdue_result.scalar() or 0

    # Due today
    today_result = await db.execute(
        select(func.count(ClientFollowUp.id))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date == date.today(),
            )
        )
    )
    due_today = today_result.scalar() or 0

    # Due this week
    week_end = date.today() + timedelta(days=7)
    week_result = await db.execute(
        select(func.count(ClientFollowUp.id))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date >= date.today(),
                ClientFollowUp.due_date <= week_end,
            )
        )
    )
    due_this_week = week_result.scalar() or 0

    return {
        "by_status": status_counts,
        "overdue": overdue,
        "due_today": due_today,
        "due_this_week": due_this_week,
        "total_pending": status_counts.get("pending", 0),
    }


@router.get("/{followup_id}", response_model=FollowUpDetailResponse)
async def get_follow_up(
    followup_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific follow-up."""
    result = await db.execute(
        select(ClientFollowUp)
        .options(selectinload(ClientFollowUp.client))
        .where(ClientFollowUp.id == followup_id)
    )
    follow_up = result.scalar_one_or_none()

    if not follow_up:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up not found"
        )

    return follow_up


@router.post("", response_model=FollowUpResponse, status_code=status.HTTP_201_CREATED)
async def create_follow_up(
    followup_data: FollowUpCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a new follow-up reminder."""
    # Verify client exists (if provided)
    if followup_data.client_id:
        client_result = await db.execute(
            select(Client).where(Client.id == followup_data.client_id)
        )
        if not client_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Client not found"
            )

    # Verify ticket if provided
    if followup_data.ticket_id:
        ticket_result = await db.execute(
            select(DiscordTicket).where(DiscordTicket.id == followup_data.ticket_id)
        )
        if not ticket_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ticket not found"
            )

    follow_up = ClientFollowUp(**followup_data.model_dump())
    db.add(follow_up)
    await db.flush()
    await db.refresh(follow_up)
    return follow_up


@router.patch("/{followup_id}", response_model=FollowUpResponse)
async def update_follow_up(
    followup_id: UUID,
    followup_data: FollowUpUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a follow-up."""
    result = await db.execute(
        select(ClientFollowUp).where(ClientFollowUp.id == followup_id)
    )
    follow_up = result.scalar_one_or_none()

    if not follow_up:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up not found"
        )

    update_data = followup_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(follow_up, field, value)

    await db.flush()
    await db.refresh(follow_up)
    return follow_up


@router.post("/{followup_id}/complete", response_model=FollowUpResponse)
async def complete_follow_up(
    followup_id: UUID,
    status: FollowUpStatus = Query(FollowUpStatus.CONTACTED),
    notes: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Mark a follow-up as completed."""
    result = await db.execute(
        select(ClientFollowUp).where(ClientFollowUp.id == followup_id)
    )
    follow_up = result.scalar_one_or_none()

    if not follow_up:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up not found"
        )

    follow_up.status = status
    follow_up.completed_at = datetime.utcnow()
    if notes:
        follow_up.notes = notes

    await db.flush()
    await db.refresh(follow_up)
    return follow_up


@router.post("/{followup_id}/reschedule", response_model=FollowUpResponse)
async def reschedule_follow_up(
    followup_id: UUID,
    new_date: date,
    reason: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Reschedule a follow-up to a new date."""
    result = await db.execute(
        select(ClientFollowUp).where(ClientFollowUp.id == followup_id)
    )
    follow_up = result.scalar_one_or_none()

    if not follow_up:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up not found"
        )

    follow_up.due_date = new_date
    follow_up.status = FollowUpStatus.PENDING
    if reason:
        old_notes = follow_up.notes or ""
        follow_up.notes = f"{old_notes}\nRescheduled: {reason}".strip()

    await db.flush()
    await db.refresh(follow_up)
    return follow_up


@router.delete("/{followup_id}", response_model=MessageResponse)
async def delete_follow_up(
    followup_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a follow-up."""
    result = await db.execute(
        select(ClientFollowUp).where(ClientFollowUp.id == followup_id)
    )
    follow_up = result.scalar_one_or_none()

    if not follow_up:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Follow-up not found"
        )

    await db.delete(follow_up)
    return MessageResponse(message="Follow-up deleted successfully")
