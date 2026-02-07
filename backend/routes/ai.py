"""
AI API Routes.

Endpoints for:
- Ticket summarization
- Issue extraction
- Sentiment analysis
"""

from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import User, DiscordTicket, TicketMessage, DiscordBotSettings
from services import AIService, get_ai_service, summarize_ticket_and_save

router = APIRouter(prefix="/ai", tags=["AI"])


# ==================== Schemas ====================

class SummarizeRequest(BaseModel):
    """Summarize request."""
    ticket_id: str
    api_key: Optional[str] = None  # Optional override


class SummarizeResponse(BaseModel):
    """Summarize response."""
    ticket_id: str
    summary: Optional[str]
    status: str
    message: str


class AIStatusResponse(BaseModel):
    """AI service status response."""
    is_available: bool
    has_api_key: bool
    model: str = "gemini-1.5-flash"


class IssuesResponse(BaseModel):
    """Issues extraction response."""
    ticket_id: str
    issues: list
    status: str


class SentimentResponse(BaseModel):
    """Sentiment analysis response."""
    ticket_id: str
    sentiment: dict
    status: str


class SuggestionResponse(BaseModel):
    """Response suggestion."""
    ticket_id: str
    suggestion: Optional[str]
    status: str


# ==================== AI Status ====================

@router.get("/status", response_model=AIStatusResponse)
async def get_ai_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Check AI service availability."""
    service = await get_ai_service(db)

    return AIStatusResponse(
        is_available=service.is_available,
        has_api_key=bool(service.api_key),
    )


@router.post("/configure")
async def configure_ai(
    api_key: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Configure AI service with API key."""
    # Save to bot settings
    result = await db.execute(select(DiscordBotSettings).limit(1))
    settings = result.scalar_one_or_none()

    if not settings:
        from uuid import uuid4
        settings = DiscordBotSettings(id=uuid4())
        db.add(settings)

    settings.default_gemini_api_key = api_key
    await db.commit()

    # Test the key
    service = AIService()
    service.configure(api_key)

    return {
        "status": "success" if service.is_available else "invalid",
        "message": "API key configured successfully" if service.is_available else "Invalid API key",
        "is_available": service.is_available,
    }


# ==================== Summarization ====================

@router.post("/summarize", response_model=SummarizeResponse)
async def summarize_ticket(
    data: SummarizeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Generate AI summary for a ticket."""
    try:
        summary = await summarize_ticket_and_save(
            db=db,
            ticket_id=data.ticket_id,
            api_key=data.api_key
        )

        if summary:
            return SummarizeResponse(
                ticket_id=data.ticket_id,
                summary=summary,
                status="success",
                message="Summary generated successfully"
            )
        else:
            return SummarizeResponse(
                ticket_id=data.ticket_id,
                summary=None,
                status="error",
                message="Could not generate summary. Check AI service configuration."
            )

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error generating summary: {str(e)}"
        )


@router.post("/summarize/batch")
async def summarize_tickets_batch(
    ticket_ids: list[str],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Generate AI summaries for multiple tickets."""
    results = []

    for ticket_id in ticket_ids:
        try:
            summary = await summarize_ticket_and_save(db=db, ticket_id=ticket_id)
            results.append({
                "ticket_id": ticket_id,
                "status": "success" if summary else "skipped",
                "has_summary": bool(summary)
            })
        except Exception as e:
            results.append({
                "ticket_id": ticket_id,
                "status": "error",
                "error": str(e)
            })

    success_count = sum(1 for r in results if r["status"] == "success")

    return {
        "total": len(ticket_ids),
        "success": success_count,
        "failed": len(ticket_ids) - success_count,
        "results": results
    }


# ==================== Issue Extraction ====================

@router.get("/issues/{ticket_id}", response_model=IssuesResponse)
async def extract_issues(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Extract key issues from a ticket conversation."""
    # Get messages
    result = await db.execute(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.sent_at)
    )
    messages = result.scalars().all()

    if not messages:
        return IssuesResponse(
            ticket_id=str(ticket_id),
            issues=[],
            status="no_messages"
        )

    # Get AI service
    service = await get_ai_service(db)

    if not service.is_available:
        return IssuesResponse(
            ticket_id=str(ticket_id),
            issues=[],
            status="ai_unavailable"
        )

    issues = await service.extract_key_issues(messages)

    return IssuesResponse(
        ticket_id=str(ticket_id),
        issues=issues or [],
        status="success" if issues else "error"
    )


# ==================== Sentiment Analysis ====================

@router.get("/sentiment/{ticket_id}", response_model=SentimentResponse)
async def analyze_sentiment(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Analyze sentiment of a ticket conversation."""
    # Get messages
    result = await db.execute(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.sent_at)
    )
    messages = result.scalars().all()

    if not messages:
        return SentimentResponse(
            ticket_id=str(ticket_id),
            sentiment={"overall": "unknown"},
            status="no_messages"
        )

    # Get AI service
    service = await get_ai_service(db)

    if not service.is_available:
        return SentimentResponse(
            ticket_id=str(ticket_id),
            sentiment={"overall": "unknown"},
            status="ai_unavailable"
        )

    sentiment = await service.detect_sentiment(messages)

    return SentimentResponse(
        ticket_id=str(ticket_id),
        sentiment=sentiment or {"overall": "unknown"},
        status="success" if sentiment else "error"
    )


# ==================== Response Suggestions ====================

@router.get("/suggest/{ticket_id}", response_model=SuggestionResponse)
async def suggest_response(
    ticket_id: UUID,
    context: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get AI-suggested response for a ticket."""
    # Get messages
    result = await db.execute(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.sent_at)
    )
    messages = result.scalars().all()

    if not messages:
        return SuggestionResponse(
            ticket_id=str(ticket_id),
            suggestion=None,
            status="no_messages"
        )

    # Get AI service
    service = await get_ai_service(db)

    if not service.is_available:
        return SuggestionResponse(
            ticket_id=str(ticket_id),
            suggestion=None,
            status="ai_unavailable"
        )

    suggestion = await service.suggest_response(messages, context)

    return SuggestionResponse(
        ticket_id=str(ticket_id),
        suggestion=suggestion,
        status="success" if suggestion else "error"
    )
