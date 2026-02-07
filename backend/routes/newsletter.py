"""Newsletter subscription routes."""

from typing import Annotated, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db, get_current_admin_user
from models.user import User
from schemas import (
    NewsletterSubscribeRequest,
    NewsletterUnsubscribeRequest,
    NewsletterSubscriberResponse,
    NewsletterSubscriberListResponse,
    MessageResponse,
)
from services import NewsletterService

router = APIRouter()


@router.post(
    "/subscribe",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subscribe to newsletter",
    description="Subscribe an email address to the newsletter.",
)
async def subscribe(
    data: NewsletterSubscribeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Subscribe to the newsletter.

    If the email is already subscribed, returns success.
    If previously unsubscribed, reactivates the subscription.
    """
    newsletter_service = NewsletterService(db)

    # Get IP address for tracking
    ip_address = request.client.host if request.client else None

    subscriber = await newsletter_service.subscribe(data, ip_address=ip_address)

    if subscriber.unsubscribed_at is None:
        return MessageResponse(message="Successfully subscribed to newsletter")
    else:
        return MessageResponse(message="Subscription reactivated")


@router.post(
    "/unsubscribe",
    response_model=MessageResponse,
    summary="Unsubscribe from newsletter",
    description="Unsubscribe an email address from the newsletter.",
)
async def unsubscribe(
    data: NewsletterUnsubscribeRequest,
    db: AsyncSession = Depends(get_db),
):
    """Unsubscribe from the newsletter."""
    newsletter_service = NewsletterService(db)
    subscriber = await newsletter_service.unsubscribe(data.email)

    if not subscriber:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Email not found in subscribers",
        )

    return MessageResponse(message="Successfully unsubscribed from newsletter")


@router.get(
    "/subscribers",
    response_model=List[NewsletterSubscriberListResponse],
    summary="List subscribers",
    description="List all newsletter subscribers. Admin only.",
)
async def list_subscribers(
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
    active_only: bool = Query(True, description="Only return active subscribers"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(100, ge=1, le=500, description="Maximum records to return"),
):
    """
    List newsletter subscribers.

    Admin only endpoint. Supports filtering by active status and pagination.
    """
    newsletter_service = NewsletterService(db)

    is_active = True if active_only else None
    subscribers = await newsletter_service.get_all(
        skip=skip,
        limit=limit,
        is_active=is_active,
    )

    return subscribers


@router.get(
    "/subscribers/count",
    summary="Get subscriber counts",
    description="Get total and active subscriber counts. Admin only.",
)
async def get_subscriber_counts(
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Get newsletter subscriber counts."""
    newsletter_service = NewsletterService(db)

    total = await newsletter_service.get_count()
    active = await newsletter_service.get_active_count()

    return {
        "total": total,
        "active": active,
        "unsubscribed": total - active,
    }


@router.get(
    "/subscribers/{subscriber_id}",
    response_model=NewsletterSubscriberResponse,
    summary="Get subscriber",
    description="Get a specific subscriber by ID. Admin only.",
)
async def get_subscriber(
    subscriber_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Get a specific subscriber."""
    newsletter_service = NewsletterService(db)
    subscriber = await newsletter_service.get_by_id(subscriber_id)

    if not subscriber:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscriber not found",
        )

    return subscriber


@router.delete(
    "/subscribers/{subscriber_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete subscriber",
    description="Permanently delete a subscriber (for GDPR compliance). Admin only.",
)
async def delete_subscriber(
    subscriber_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Delete a subscriber permanently.

    Use this for GDPR data deletion requests.
    """
    newsletter_service = NewsletterService(db)
    subscriber = await newsletter_service.get_by_id(subscriber_id)

    if not subscriber:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscriber not found",
        )

    await newsletter_service.delete(subscriber)


@router.get(
    "/export",
    summary="Export active emails",
    description="Export all active subscriber emails. Admin only.",
)
async def export_emails(
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Export all active subscriber emails.

    Returns a list of email addresses for use with email marketing tools.
    """
    newsletter_service = NewsletterService(db)
    emails = await newsletter_service.export_active_emails()

    return {
        "count": len(emails),
        "emails": emails,
    }
