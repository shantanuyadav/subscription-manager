"""
API routes for dashboard and analytics.
"""

from datetime import date, timedelta
from decimal import Decimal
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, and_, extract
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import (
    User, Client, Subscription, Payment, DiscordTicket,
    ClientFollowUp, IPTVServer, PlexServer, DailyStat,
    ServiceType, SubscriptionStatus, PaymentStatus,
    TicketStatus, FollowUpStatus,
)
from schemas import DashboardStats, RevenueByService, SubscriptionsByStatus

router = APIRouter()


@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get comprehensive dashboard statistics."""
    today = date.today()
    seven_days = today + timedelta(days=7)
    month_start = today.replace(day=1)
    last_month_start = (month_start - timedelta(days=1)).replace(day=1)
    last_month_end = month_start - timedelta(days=1)

    # Total clients
    clients_result = await db.execute(select(func.count(Client.id)))
    total_clients = clients_result.scalar() or 0

    # Active subscriptions
    active_result = await db.execute(
        select(func.count(Subscription.id))
        .where(Subscription.status == SubscriptionStatus.ACTIVE)
    )
    active_subscriptions = active_result.scalar() or 0

    # Expiring soon (7 days)
    expiring_result = await db.execute(
        select(func.count(Subscription.id))
        .where(
            and_(
                Subscription.status == SubscriptionStatus.ACTIVE,
                Subscription.end_date <= seven_days,
                Subscription.end_date >= today,
            )
        )
    )
    expiring_soon = expiring_result.scalar() or 0

    # Revenue this month
    revenue_this_month_result = await db.execute(
        select(func.sum(Payment.amount))
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= month_start)
    )
    revenue_this_month = revenue_this_month_result.scalar() or Decimal("0")

    # Revenue last month
    revenue_last_month_result = await db.execute(
        select(func.sum(Payment.amount))
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= last_month_start)
        .where(Payment.payment_date <= last_month_end)
    )
    revenue_last_month = revenue_last_month_result.scalar() or Decimal("0")

    # Pending follow-ups
    pending_followups_result = await db.execute(
        select(func.count(ClientFollowUp.id))
        .where(ClientFollowUp.status == FollowUpStatus.PENDING)
    )
    pending_follow_ups = pending_followups_result.scalar() or 0

    # Open tickets
    open_tickets_result = await db.execute(
        select(func.count(DiscordTicket.id))
        .where(
            DiscordTicket.status.in_([
                TicketStatus.OPEN,
                TicketStatus.IN_PROGRESS,
                TicketStatus.WAITING,
            ])
        )
    )
    open_tickets = open_tickets_result.scalar() or 0

    # IPTV subscribers
    iptv_result = await db.execute(
        select(func.count(Subscription.id))
        .where(Subscription.service_type == ServiceType.IPTV)
        .where(Subscription.status == SubscriptionStatus.ACTIVE)
    )
    iptv_subscribers = iptv_result.scalar() or 0

    # Plex subscribers
    plex_result = await db.execute(
        select(func.count(Subscription.id))
        .where(Subscription.service_type == ServiceType.PLEX)
        .where(Subscription.status == SubscriptionStatus.ACTIVE)
    )
    plex_subscribers = plex_result.scalar() or 0

    # Active servers
    active_iptv_result = await db.execute(
        select(func.count(IPTVServer.id))
        .where(IPTVServer.is_active == True)
    )
    active_iptv_servers = active_iptv_result.scalar() or 0

    active_plex_result = await db.execute(
        select(func.count(PlexServer.id))
        .where(PlexServer.is_active == True)
    )
    active_plex_servers = active_plex_result.scalar() or 0

    return DashboardStats(
        total_clients=total_clients,
        active_subscriptions=active_subscriptions,
        expiring_soon=expiring_soon,
        revenue_this_month=revenue_this_month,
        revenue_last_month=revenue_last_month,
        pending_follow_ups=pending_follow_ups,
        open_tickets=open_tickets,
        iptv_subscribers=iptv_subscribers,
        plex_subscribers=plex_subscribers,
        active_iptv_servers=active_iptv_servers,
        active_plex_servers=active_plex_servers,
    )


@router.get("/revenue-by-service")
async def get_revenue_by_service(
    period: str = Query("month", description="Period: week, month, quarter, year"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get revenue breakdown by service type."""
    today = date.today()

    if period == "week":
        start_date = today - timedelta(days=7)
    elif period == "month":
        start_date = today - timedelta(days=30)
    elif period == "quarter":
        start_date = today - timedelta(days=90)
    elif period == "year":
        start_date = today - timedelta(days=365)
    else:
        start_date = today - timedelta(days=30)

    # Get payments with subscriptions to determine service type
    iptv_revenue = Decimal("0")
    plex_revenue = Decimal("0")

    # IPTV revenue
    iptv_result = await db.execute(
        select(func.sum(Payment.amount))
        .join(Subscription, Payment.subscription_id == Subscription.id)
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= start_date)
        .where(Subscription.service_type == ServiceType.IPTV)
    )
    iptv_revenue = iptv_result.scalar() or Decimal("0")

    # Plex revenue
    plex_result = await db.execute(
        select(func.sum(Payment.amount))
        .join(Subscription, Payment.subscription_id == Subscription.id)
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= start_date)
        .where(Subscription.service_type == ServiceType.PLEX)
    )
    plex_revenue = plex_result.scalar() or Decimal("0")

    # Payments without subscription (general)
    other_result = await db.execute(
        select(func.sum(Payment.amount))
        .where(Payment.status == PaymentStatus.COMPLETED)
        .where(Payment.payment_date >= start_date)
        .where(Payment.subscription_id.is_(None))
    )
    other_revenue = other_result.scalar() or Decimal("0")

    total = iptv_revenue + plex_revenue + other_revenue

    return {
        "period": period,
        "start_date": start_date.isoformat(),
        "iptv": float(iptv_revenue),
        "plex": float(plex_revenue),
        "other": float(other_revenue),
        "total": float(total),
    }


@router.get("/subscriptions-by-status")
async def get_subscriptions_by_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get subscription counts by status."""
    status_counts = {}
    for s in SubscriptionStatus:
        result = await db.execute(
            select(func.count(Subscription.id)).where(Subscription.status == s)
        )
        status_counts[s.value] = result.scalar() or 0

    return {
        "active": status_counts.get("active", 0),
        "expired": status_counts.get("expired", 0),
        "cancelled": status_counts.get("cancelled", 0),
        "pending": status_counts.get("pending", 0),
        "trial": status_counts.get("trial", 0),
    }


@router.get("/monthly-trend")
async def get_monthly_trend(
    months: int = Query(6, ge=1, le=24),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get monthly revenue and subscription trend."""
    today = date.today()
    trend = []

    for i in range(months - 1, -1, -1):
        # Calculate month boundaries
        if i == 0:
            month_start = today.replace(day=1)
            month_end = today
        else:
            first_of_month = today.replace(day=1)
            for _ in range(i):
                first_of_month = (first_of_month - timedelta(days=1)).replace(day=1)
            month_start = first_of_month
            if i == 1:
                month_end = today.replace(day=1) - timedelta(days=1)
            else:
                next_month = first_of_month + timedelta(days=32)
                month_end = next_month.replace(day=1) - timedelta(days=1)

        # Revenue for month
        revenue_result = await db.execute(
            select(func.sum(Payment.amount))
            .where(Payment.status == PaymentStatus.COMPLETED)
            .where(Payment.payment_date >= month_start)
            .where(Payment.payment_date <= month_end)
        )
        revenue = revenue_result.scalar() or Decimal("0")

        # New subscriptions
        new_subs_result = await db.execute(
            select(func.count(Subscription.id))
            .where(Subscription.start_date >= month_start)
            .where(Subscription.start_date <= month_end)
        )
        new_subscriptions = new_subs_result.scalar() or 0

        # New clients
        new_clients_result = await db.execute(
            select(func.count(Client.id))
            .where(Client.created_at >= month_start)
            .where(func.date(Client.created_at) <= month_end)
        )
        new_clients = new_clients_result.scalar() or 0

        trend.append({
            "month": month_start.strftime("%Y-%m"),
            "month_name": month_start.strftime("%B %Y"),
            "revenue": float(revenue),
            "new_subscriptions": new_subscriptions,
            "new_clients": new_clients,
        })

    return {"months": months, "trend": trend}


@router.get("/activity-feed")
async def get_activity_feed(
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get recent activity feed."""
    activities = []

    # Recent subscriptions
    subs_result = await db.execute(
        select(Subscription, Client.name)
        .join(Client)
        .order_by(Subscription.created_at.desc())
        .limit(limit // 3)
    )
    for sub, client_name in subs_result.all():
        activities.append({
            "type": "subscription",
            "timestamp": sub.created_at.isoformat(),
            "message": f"New {sub.service_type.value.upper()} subscription for {client_name}",
            "entity_id": str(sub.id),
        })

    # Recent payments
    payments_result = await db.execute(
        select(Payment, Client.name)
        .join(Client)
        .where(Payment.status == PaymentStatus.COMPLETED)
        .order_by(Payment.created_at.desc())
        .limit(limit // 3)
    )
    for payment, client_name in payments_result.all():
        activities.append({
            "type": "payment",
            "timestamp": payment.created_at.isoformat(),
            "message": f"Payment of ${payment.amount} from {client_name}",
            "entity_id": str(payment.id),
        })

    # Recent tickets
    tickets_result = await db.execute(
        select(DiscordTicket)
        .order_by(DiscordTicket.created_at.desc())
        .limit(limit // 3)
    )
    for ticket in tickets_result.scalars().all():
        activities.append({
            "type": "ticket",
            "timestamp": ticket.created_at.isoformat(),
            "message": f"Ticket: {ticket.subject[:50]}...",
            "entity_id": str(ticket.id),
        })

    # Sort by timestamp
    activities.sort(key=lambda x: x["timestamp"], reverse=True)

    return {"activities": activities[:limit]}


@router.get("/alerts")
async def get_alerts(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get current alerts and notifications."""
    today = date.today()
    seven_days = today + timedelta(days=7)
    alerts = []

    # Expiring subscriptions
    expiring_result = await db.execute(
        select(func.count(Subscription.id))
        .where(
            and_(
                Subscription.status == SubscriptionStatus.ACTIVE,
                Subscription.end_date <= seven_days,
                Subscription.end_date >= today,
            )
        )
    )
    expiring_count = expiring_result.scalar() or 0
    if expiring_count > 0:
        alerts.append({
            "type": "warning",
            "category": "subscriptions",
            "message": f"{expiring_count} subscription(s) expiring in the next 7 days",
            "count": expiring_count,
            "action": "/dashboard/subscriptions?expiring=true",
        })

    # Overdue follow-ups
    overdue_result = await db.execute(
        select(func.count(ClientFollowUp.id))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date < today,
            )
        )
    )
    overdue_count = overdue_result.scalar() or 0
    if overdue_count > 0:
        alerts.append({
            "type": "error",
            "category": "followups",
            "message": f"{overdue_count} overdue follow-up(s) require attention",
            "count": overdue_count,
            "action": "/dashboard/followups?overdue=true",
        })

    # Follow-ups due today
    today_followups_result = await db.execute(
        select(func.count(ClientFollowUp.id))
        .where(
            and_(
                ClientFollowUp.status == FollowUpStatus.PENDING,
                ClientFollowUp.due_date == today,
            )
        )
    )
    today_followups_count = today_followups_result.scalar() or 0
    if today_followups_count > 0:
        alerts.append({
            "type": "info",
            "category": "followups",
            "message": f"{today_followups_count} follow-up(s) due today",
            "count": today_followups_count,
            "action": "/dashboard/followups?due_today=true",
        })

    # Open high-priority tickets
    urgent_tickets_result = await db.execute(
        select(func.count(DiscordTicket.id))
        .where(
            and_(
                DiscordTicket.status.in_([TicketStatus.OPEN, TicketStatus.IN_PROGRESS]),
                DiscordTicket.priority.in_(["high", "urgent"]),
            )
        )
    )
    urgent_tickets_count = urgent_tickets_result.scalar() or 0
    if urgent_tickets_count > 0:
        alerts.append({
            "type": "warning",
            "category": "tickets",
            "message": f"{urgent_tickets_count} high-priority ticket(s) need attention",
            "count": urgent_tickets_count,
            "action": "/dashboard/tickets?priority=high",
        })

    # Unconverted sales opportunities
    unconverted_result = await db.execute(
        select(func.count(DiscordTicket.id))
        .where(
            and_(
                DiscordTicket.is_sales_opportunity == True,
                DiscordTicket.converted_to_sale == False,
            )
        )
    )
    unconverted_count = unconverted_result.scalar() or 0
    if unconverted_count > 0:
        alerts.append({
            "type": "info",
            "category": "sales",
            "message": f"{unconverted_count} potential sales opportunity/ies to follow up",
            "count": unconverted_count,
            "action": "/dashboard/tickets?sales=true",
        })

    return {"alerts": alerts, "total": len(alerts)}
