"""
API routes for payment management.
"""

from datetime import date, timedelta
from decimal import Decimal
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import (
    User, Client, Payment, Subscription,
    PaymentMethod, PaymentStatus,
)
from schemas import (
    PaymentCreate,
    PaymentUpdate,
    PaymentResponse,
    MessageResponse,
)

router = APIRouter()


@router.get("", response_model=List[PaymentResponse])
async def list_payments(
    status: Optional[PaymentStatus] = Query(None),
    method: Optional[PaymentMethod] = Query(None),
    client_id: Optional[UUID] = Query(None),
    subscription_id: Optional[UUID] = Query(None),
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all payments with optional filtering."""
    query = select(Payment)

    if status:
        query = query.where(Payment.status == status)

    if method:
        query = query.where(Payment.payment_method == method)

    if client_id:
        query = query.where(Payment.client_id == client_id)

    if subscription_id:
        query = query.where(Payment.subscription_id == subscription_id)

    if from_date:
        query = query.where(Payment.payment_date >= from_date)

    if to_date:
        query = query.where(Payment.payment_date <= to_date)

    query = query.order_by(Payment.payment_date.desc()).offset(offset).limit(limit)

    result = await db.execute(query)
    payments = result.scalars().all()
    return payments


@router.get("/stats")
async def get_payment_stats(
    period: str = Query("month", description="Period: day, week, month, year"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get payment statistics for a period."""
    today = date.today()

    if period == "day":
        start_date = today
    elif period == "week":
        start_date = today - timedelta(days=7)
    elif period == "month":
        start_date = today - timedelta(days=30)
    elif period == "year":
        start_date = today - timedelta(days=365)
    else:
        start_date = today - timedelta(days=30)

    # Total revenue
    revenue_result = await db.execute(
        select(func.sum(Payment.amount))
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= start_date)
    )
    total_revenue = revenue_result.scalar() or Decimal("0")

    # Count by method
    method_stats = {}
    for m in PaymentMethod:
        result = await db.execute(
            select(func.sum(Payment.amount))
            .where(Payment.payment_method == m)
            .where(Payment.status == PaymentStatus.COMPLETED)
            .where(Payment.payment_date >= start_date)
        )
        amount = result.scalar() or Decimal("0")
        if amount > 0:
            method_stats[m.value] = float(amount)

    # Count by status
    status_counts = {}
    for s in PaymentStatus:
        result = await db.execute(
            select(func.count(Payment.id))
            .where(Payment.status == s)
            .where(Payment.payment_date >= start_date)
        )
        status_counts[s.value] = result.scalar() or 0

    # Transaction count
    tx_result = await db.execute(
        select(func.count(Payment.id))
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= start_date)
    )
    transaction_count = tx_result.scalar() or 0

    return {
        "period": period,
        "start_date": start_date.isoformat(),
        "total_revenue": float(total_revenue),
        "transaction_count": transaction_count,
        "average_payment": float(total_revenue / transaction_count) if transaction_count > 0 else 0,
        "by_method": method_stats,
        "by_status": status_counts,
    }


@router.get("/revenue-trend")
async def get_revenue_trend(
    days: int = Query(30, ge=7, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get daily revenue trend."""
    start_date = date.today() - timedelta(days=days)

    # Get daily revenue
    result = await db.execute(
        select(
            Payment.payment_date,
            func.sum(Payment.amount).label("revenue"),
            func.count(Payment.id).label("count"),
        )
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= start_date)
        .group_by(Payment.payment_date)
        .order_by(Payment.payment_date)
    )

    rows = result.all()
    trend = [
        {
            "date": row.payment_date.isoformat(),
            "revenue": float(row.revenue),
            "transactions": row.count,
        }
        for row in rows
    ]

    return {"days": days, "trend": trend}


@router.get("/{payment_id}", response_model=PaymentResponse)
async def get_payment(
    payment_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific payment."""
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()

    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found"
        )

    return payment


@router.post("", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
async def create_payment(
    payment_data: PaymentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Record a new payment."""
    # Verify client exists
    client_result = await db.execute(
        select(Client).where(Client.id == payment_data.client_id)
    )
    client = client_result.scalar_one_or_none()
    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    # Verify subscription if provided
    if payment_data.subscription_id:
        sub_result = await db.execute(
            select(Subscription).where(Subscription.id == payment_data.subscription_id)
        )
        if not sub_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Subscription not found"
            )

    payment = Payment(**payment_data.model_dump())
    db.add(payment)

    # Update client total spent if completed
    if payment_data.status == PaymentStatus.COMPLETED:
        client.total_spent = (client.total_spent or Decimal("0")) + payment_data.amount

    await db.flush()
    await db.refresh(payment)
    return payment


@router.patch("/{payment_id}", response_model=PaymentResponse)
async def update_payment(
    payment_id: UUID,
    payment_data: PaymentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a payment."""
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()

    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found"
        )

    old_status = payment.status
    update_data = payment_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(payment, field, value)

    # Update client total if status changed to/from completed
    new_status = update_data.get("status")
    if new_status:
        client_result = await db.execute(
            select(Client).where(Client.id == payment.client_id)
        )
        client = client_result.scalar_one_or_none()
        if client:
            if old_status != PaymentStatus.COMPLETED and new_status == PaymentStatus.COMPLETED:
                client.total_spent = (client.total_spent or Decimal("0")) + payment.amount
            elif old_status == PaymentStatus.COMPLETED and new_status != PaymentStatus.COMPLETED:
                client.total_spent = max(Decimal("0"), (client.total_spent or Decimal("0")) - payment.amount)

    await db.flush()
    await db.refresh(payment)
    return payment


@router.delete("/{payment_id}", response_model=MessageResponse)
async def delete_payment(
    payment_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a payment."""
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()

    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found"
        )

    # Update client total if was completed
    if payment.status == PaymentStatus.COMPLETED:
        client_result = await db.execute(
            select(Client).where(Client.id == payment.client_id)
        )
        client = client_result.scalar_one_or_none()
        if client:
            client.total_spent = max(Decimal("0"), (client.total_spent or Decimal("0")) - payment.amount)

    await db.delete(payment)
    return MessageResponse(message="Payment deleted successfully")
