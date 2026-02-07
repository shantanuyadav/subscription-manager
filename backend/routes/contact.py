"""Contact submission routes."""

from typing import Annotated, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from dependencies import get_db, get_current_admin_user
from models.user import User
from models.contact import ContactStatus
from schemas import (
    ContactSubmissionCreate,
    ContactSubmissionResponse,
    ContactSubmissionUpdate,
    ContactSubmissionListResponse,
    PaginatedResponse,
    PaginationParams,
    MessageResponse,
)
from services import ContactService

router = APIRouter()


@router.post(
    "",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit contact form",
    description="Submit a contact form inquiry. No authentication required.",
)
async def submit_contact(
    contact_data: ContactSubmissionCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Submit a contact form.

    Captures the sender's name, email, optional company, and message.
    Also stores IP address and user agent for spam prevention.
    """
    contact_service = ContactService(db)

    # Get client metadata for spam prevention
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    await contact_service.create(
        contact_data,
        ip_address=ip_address,
        user_agent=user_agent,
    )

    return MessageResponse(message="Contact form submitted successfully")


@router.get(
    "",
    response_model=List[ContactSubmissionListResponse],
    summary="List contact submissions",
    description="List all contact form submissions. Admin only.",
)
async def list_contacts(
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
    status_filter: Optional[ContactStatus] = Query(
        None,
        alias="status",
        description="Filter by status",
    ),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum records to return"),
):
    """
    List contact form submissions.

    Admin only endpoint. Supports filtering by status and pagination.
    """
    contact_service = ContactService(db)

    submissions = await contact_service.get_all(
        skip=skip,
        limit=limit,
        status=status_filter,
    )

    return submissions


@router.get(
    "/count",
    summary="Get submission counts",
    description="Get total and unread contact submission counts. Admin only.",
)
async def get_contact_counts(
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Get contact submission counts."""
    contact_service = ContactService(db)

    total = await contact_service.get_count()
    unread = await contact_service.get_unread_count()

    return {
        "total": total,
        "unread": unread,
    }


@router.get(
    "/{submission_id}",
    response_model=ContactSubmissionResponse,
    summary="Get contact submission",
    description="Get a specific contact submission by ID. Admin only.",
)
async def get_contact(
    submission_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Get a specific contact submission."""
    contact_service = ContactService(db)
    submission = await contact_service.get_by_id(submission_id)

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact submission not found",
        )

    return submission


@router.patch(
    "/{submission_id}",
    response_model=ContactSubmissionResponse,
    summary="Update contact submission",
    description="Update a contact submission's status or notes. Admin only.",
)
async def update_contact(
    submission_id: UUID,
    update_data: ContactSubmissionUpdate,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Update a contact submission."""
    contact_service = ContactService(db)
    submission = await contact_service.get_by_id(submission_id)

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact submission not found",
        )

    updated = await contact_service.update(submission, update_data)
    return updated


@router.patch(
    "/{submission_id}/read",
    response_model=MessageResponse,
    summary="Mark as read",
    description="Mark a contact submission as read. Admin only.",
)
async def mark_contact_read(
    submission_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Mark a contact submission as read."""
    contact_service = ContactService(db)
    submission = await contact_service.get_by_id(submission_id)

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact submission not found",
        )

    await contact_service.mark_as_read(submission)
    return MessageResponse(message="Contact marked as read")


@router.patch(
    "/{submission_id}/replied",
    response_model=MessageResponse,
    summary="Mark as replied",
    description="Mark a contact submission as replied. Admin only.",
)
async def mark_contact_replied(
    submission_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Mark a contact submission as replied."""
    contact_service = ContactService(db)
    submission = await contact_service.get_by_id(submission_id)

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact submission not found",
        )

    await contact_service.mark_as_replied(submission)
    return MessageResponse(message="Contact marked as replied")


@router.patch(
    "/{submission_id}/archive",
    response_model=MessageResponse,
    summary="Archive submission",
    description="Archive a contact submission. Admin only.",
)
async def archive_contact(
    submission_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Archive a contact submission."""
    contact_service = ContactService(db)
    submission = await contact_service.get_by_id(submission_id)

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact submission not found",
        )

    await contact_service.archive(submission)
    return MessageResponse(message="Contact archived")


@router.delete(
    "/{submission_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete submission",
    description="Permanently delete a contact submission. Admin only.",
)
async def delete_contact(
    submission_id: UUID,
    admin_user: Annotated[User, Depends(get_current_admin_user)],
    db: AsyncSession = Depends(get_db),
):
    """Delete a contact submission."""
    contact_service = ContactService(db)
    submission = await contact_service.get_by_id(submission_id)

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact submission not found",
        )

    await contact_service.delete(submission)
