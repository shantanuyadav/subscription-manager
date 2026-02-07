"""
Ticket Messages API Routes.

Endpoints for:
- Fetching ticket messages
- Searching messages
- Message statistics
"""

from typing import Optional, List
from uuid import UUID
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import User, TicketMessage, DiscordTicket
from services import DiscordService, SearchService

router = APIRouter(prefix="/messages", tags=["Messages"])


# ==================== Schemas ====================

class MessageResponse(BaseModel):
    """Message response."""
    id: str
    discord_message_id: str
    author_discord_id: str
    author_username: str
    author_display_name: Optional[str]
    author_avatar: Optional[str]
    is_staff: bool
    is_bot: bool
    content: str
    attachments: Optional[List[dict]]
    embeds: Optional[List[dict]]
    reactions: Optional[List[dict]]
    message_type: str
    reply_to_message_id: Optional[str]
    is_pinned: bool
    sent_at: str
    edited_at: Optional[str]

    class Config:
        from_attributes = True


class SendMessageRequest(BaseModel):
    """Request to send a message to a ticket's Discord channel."""
    content: str


class SendMessageResponse(BaseModel):
    """Response from sending a message."""
    success: bool
    message_id: Optional[str] = None
    content: Optional[str] = None
    author_username: Optional[str] = None
    created_at: Optional[str] = None
    error: Optional[str] = None


class SearchResultResponse(BaseModel):
    """Search result response."""
    message_id: str
    discord_message_id: str
    content: str
    author_username: str
    author_avatar: Optional[str]
    is_staff: bool
    sent_at: str
    ticket_id: str
    ticket_subject: Optional[str]
    ticket_status: Optional[str]
    relevance: float
    highlight: str


class SearchResponse(BaseModel):
    """Search response with pagination."""
    results: List[SearchResultResponse]
    total: int
    query: str
    page: int
    page_size: int


# ==================== Message Endpoints ====================

@router.get("/ticket/{ticket_id}", response_model=List[MessageResponse])
async def get_ticket_messages(
    ticket_id: UUID,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    order: str = Query("asc", regex="^(asc|desc)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get messages for a specific ticket."""
    service = DiscordService(db)
    messages = await service.get_ticket_messages(ticket_id, limit, offset, order)

    return [
        MessageResponse(
            id=str(m.id),
            discord_message_id=m.discord_message_id,
            author_discord_id=m.author_discord_id,
            author_username=m.author_username,
            author_display_name=m.author_display_name,
            author_avatar=m.author_avatar,
            is_staff=m.is_staff,
            is_bot=m.is_bot,
            content=m.content,
            attachments=m.attachments,
            embeds=m.embeds,
            reactions=m.reactions,
            message_type=m.message_type,
            reply_to_message_id=m.reply_to_message_id,
            is_pinned=m.is_pinned,
            sent_at=m.sent_at.isoformat(),
            edited_at=m.edited_at.isoformat() if m.edited_at else None,
        )
        for m in messages
    ]


@router.get("/ticket/{ticket_id}/stats")
async def get_ticket_message_stats(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get message statistics for a ticket."""
    from sqlalchemy import select, func

    # Count total messages
    total_result = await db.execute(
        select(func.count(TicketMessage.id))
        .where(TicketMessage.ticket_id == ticket_id)
    )
    total = total_result.scalar() or 0

    # Count staff messages
    staff_result = await db.execute(
        select(func.count(TicketMessage.id))
        .where(TicketMessage.ticket_id == ticket_id)
        .where(TicketMessage.is_staff == True)
    )
    staff_count = staff_result.scalar() or 0

    # Count customer messages
    customer_result = await db.execute(
        select(func.count(TicketMessage.id))
        .where(TicketMessage.ticket_id == ticket_id)
        .where(TicketMessage.is_staff == False)
        .where(TicketMessage.is_bot == False)
    )
    customer_count = customer_result.scalar() or 0

    # Count bot messages
    bot_result = await db.execute(
        select(func.count(TicketMessage.id))
        .where(TicketMessage.ticket_id == ticket_id)
        .where(TicketMessage.is_bot == True)
    )
    bot_count = bot_result.scalar() or 0

    # Get unique participants
    participants_result = await db.execute(
        select(TicketMessage.author_username, TicketMessage.author_avatar, TicketMessage.is_staff)
        .where(TicketMessage.ticket_id == ticket_id)
        .distinct()
    )
    participants = [
        {
            "username": row[0],
            "avatar": row[1],
            "is_staff": row[2]
        }
        for row in participants_result.all()
    ]

    return {
        "total_messages": total,
        "staff_messages": staff_count,
        "customer_messages": customer_count,
        "bot_messages": bot_count,
        "participants": participants,
        "participant_count": len(participants),
    }


# ==================== Send Message ====================

@router.post("/ticket/{ticket_id}/send", response_model=SendMessageResponse)
async def send_ticket_message(
    ticket_id: UUID,
    request: SendMessageRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """
    Send a message to a ticket's Discord channel via the bot.

    The message will be sent from the bot account to the ticket's channel.
    """
    from sqlalchemy import select as sa_select

    # Get the ticket to find the discord channel ID
    result = await db.execute(
        sa_select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    if not ticket.discord_channel_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ticket has no associated Discord channel"
        )

    # Get the bot instance
    from discord_bot.bot import get_bot
    bot = await get_bot()

    if not bot:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Discord bot is not running. Start the bot first."
        )

    try:
        msg_data = await bot.send_message(ticket.discord_channel_id, request.content)

        return SendMessageResponse(
            success=True,
            message_id=msg_data["id"],
            content=msg_data["content"],
            author_username=msg_data["author_username"],
            created_at=msg_data["created_at"],
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except RuntimeError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to send message: {str(e)}"
        )


# ==================== Search Endpoints ====================

@router.get("/search", response_model=SearchResponse)
async def search_messages(
    q: str = Query(..., min_length=2, description="Search query"),
    ticket_id: Optional[UUID] = Query(None, description="Filter by ticket"),
    client_id: Optional[UUID] = Query(None, description="Filter by client"),
    author_discord_id: Optional[str] = Query(None, description="Filter by author"),
    is_staff: Optional[bool] = Query(None, description="Filter by staff/customer"),
    date_from: Optional[date] = Query(None, description="Filter from date"),
    date_to: Optional[date] = Query(None, description="Filter to date"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Search messages with full-text search."""
    search_service = SearchService(db)

    offset = (page - 1) * page_size

    results = await search_service.search_messages(
        query=q,
        ticket_id=ticket_id,
        client_id=client_id,
        author_discord_id=author_discord_id,
        is_staff=is_staff,
        date_from=date_from,
        date_to=date_to,
        limit=page_size,
        offset=offset,
    )

    total = await search_service.get_message_count(q, ticket_id)

    return SearchResponse(
        results=[
            SearchResultResponse(**r.to_dict())
            for r in results
        ],
        total=total,
        query=q,
        page=page,
        page_size=page_size,
    )


@router.get("/search/tickets")
async def search_tickets(
    q: str = Query(..., min_length=2, description="Search query"),
    status: Optional[str] = Query(None, description="Filter by status"),
    category: Optional[str] = Query(None, description="Filter by category"),
    client_id: Optional[UUID] = Query(None, description="Filter by client"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Search tickets by subject or content."""
    search_service = SearchService(db)

    offset = (page - 1) * page_size

    results = await search_service.search_tickets(
        query=q,
        status=status,
        category=category,
        client_id=client_id,
        limit=page_size,
        offset=offset,
    )

    return {
        "results": results,
        "total": len(results),  # Simplified for now
        "query": q,
        "page": page,
        "page_size": page_size,
    }


@router.get("/search/suggestions")
async def get_search_suggestions(
    q: str = Query(..., min_length=1, description="Partial query"),
    limit: int = Query(10, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get search suggestions based on partial query."""
    search_service = SearchService(db)
    suggestions = await search_service.get_search_suggestions(q, limit)

    return {
        "suggestions": suggestions,
        "query": q,
    }
