"""
API routes for Discord ticket management.
"""

from datetime import datetime, date, timedelta
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, and_, or_, delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from database import get_db
from dependencies import get_current_admin_user
from models import (
    User, Client, DiscordTicket, TicketNote, DiscordMember,
    TicketStatus, TicketPriority, TicketMessage,
)
from schemas import (
    DiscordTicketCreate,
    DiscordTicketUpdate,
    DiscordTicketResponse,
    DiscordTicketDetailResponse,
    DiscordTicketImport,
    TicketNoteCreate,
    TicketNoteUpdate,
    TicketNoteResponse,
    MessageResponse,
)

router = APIRouter()


@router.get("", response_model=List[DiscordTicketResponse])
async def list_tickets(
    status: Optional[TicketStatus] = Query(None),
    priority: Optional[TicketPriority] = Query(None),
    category: Optional[str] = Query(None),
    client_id: Optional[UUID] = Query(None),
    is_sales_opportunity: Optional[bool] = Query(None),
    converted: Optional[bool] = Query(None),
    needs_reply: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all tickets with optional filtering."""
    query = select(DiscordTicket)

    if status:
        query = query.where(DiscordTicket.status == status)

    if priority:
        query = query.where(DiscordTicket.priority == priority)

    if category:
        query = query.where(DiscordTicket.category == category)

    if client_id:
        query = query.where(DiscordTicket.client_id == client_id)

    if is_sales_opportunity is not None:
        query = query.where(DiscordTicket.is_sales_opportunity == is_sales_opportunity)

    if converted is not None:
        query = query.where(DiscordTicket.converted_to_sale == converted)

    if needs_reply is not None:
        query = query.where(DiscordTicket.needs_reply == needs_reply)

    if search:
        search_filter = f"%{search}%"
        query = query.where(
            or_(
                DiscordTicket.subject.ilike(search_filter),
                DiscordTicket.description.ilike(search_filter),
            )
        )

    query = query.order_by(DiscordTicket.last_activity.desc()).offset(offset).limit(limit)

    result = await db.execute(query)
    tickets = result.scalars().all()
    return tickets


@router.get("/open", response_model=List[DiscordTicketDetailResponse])
async def list_open_tickets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all open/in-progress tickets with client and member details."""
    result = await db.execute(
        select(DiscordTicket)
        .options(selectinload(DiscordTicket.client), selectinload(DiscordTicket.member))
        .where(
            DiscordTicket.status.in_([
                TicketStatus.OPEN,
                TicketStatus.IN_PROGRESS,
                TicketStatus.WAITING,
            ])
        )
        .order_by(
            DiscordTicket.priority.desc(),
            DiscordTicket.last_activity.desc(),
        )
    )
    tickets = result.scalars().all()
    return tickets


@router.get("/sales-opportunities", response_model=List[DiscordTicketDetailResponse])
async def list_sales_opportunities(
    include_converted: bool = Query(False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List tickets marked as sales opportunities."""
    query = (
        select(DiscordTicket)
        .options(selectinload(DiscordTicket.client), selectinload(DiscordTicket.member))
        .where(DiscordTicket.is_sales_opportunity == True)
    )

    if not include_converted:
        query = query.where(DiscordTicket.converted_to_sale == False)

    result = await db.execute(
        query.order_by(DiscordTicket.last_activity.desc())
    )
    tickets = result.scalars().all()
    return tickets


@router.get("/stats")
async def get_ticket_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get ticket statistics."""
    # Count by status
    status_counts = {}
    for s in TicketStatus:
        result = await db.execute(
            select(func.count(DiscordTicket.id)).where(DiscordTicket.status == s)
        )
        status_counts[s.value] = result.scalar() or 0

    # Count by priority
    priority_counts = {}
    for p in TicketPriority:
        result = await db.execute(
            select(func.count(DiscordTicket.id))
            .where(DiscordTicket.priority == p)
            .where(DiscordTicket.status.in_([TicketStatus.OPEN, TicketStatus.IN_PROGRESS]))
        )
        priority_counts[p.value] = result.scalar() or 0

    # Sales opportunities
    sales_result = await db.execute(
        select(func.count(DiscordTicket.id))
        .where(DiscordTicket.is_sales_opportunity == True)
    )
    total_opportunities = sales_result.scalar() or 0

    converted_result = await db.execute(
        select(func.count(DiscordTicket.id))
        .where(DiscordTicket.converted_to_sale == True)
    )
    converted = converted_result.scalar() or 0

    # Categories
    category_result = await db.execute(
        select(
            DiscordTicket.category,
            func.count(DiscordTicket.id).label("count"),
        )
        .group_by(DiscordTicket.category)
    )
    categories = {row.category: row.count for row in category_result.all()}

    return {
        "by_status": status_counts,
        "by_priority": priority_counts,
        "categories": categories,
        "sales_opportunities": total_opportunities,
        "converted_to_sales": converted,
        "conversion_rate": (converted / total_opportunities * 100) if total_opportunities > 0 else 0,
    }


@router.delete("/clear-all", response_model=MessageResponse)
async def clear_all_tickets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete ALL tickets and their associated messages/notes. Admin only."""
    # Count tickets first for the response message
    count_result = await db.execute(select(func.count(DiscordTicket.id)))
    total = count_result.scalar() or 0

    if total == 0:
        return MessageResponse(message="No tickets to delete")

    # Delete all tickets - FK constraints with ondelete=CASCADE
    # will auto-delete associated TicketMessages and TicketNotes
    # ClientFollowUp.ticket_id will be SET NULL
    await db.execute(delete(DiscordTicket))
    await db.flush()

    return MessageResponse(message=f"Deleted {total} tickets successfully")


@router.get("/{ticket_id}", response_model=DiscordTicketDetailResponse)
async def get_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a specific ticket with client and member details."""
    result = await db.execute(
        select(DiscordTicket)
        .options(selectinload(DiscordTicket.client), selectinload(DiscordTicket.member))
        .where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    return ticket


@router.get("/discord/{discord_ticket_id}", response_model=DiscordTicketDetailResponse)
async def get_ticket_by_discord_id(
    discord_ticket_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Get a ticket by Discord ticket ID."""
    result = await db.execute(
        select(DiscordTicket)
        .options(selectinload(DiscordTicket.client))
        .where(DiscordTicket.discord_ticket_id == discord_ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    return ticket


@router.post("", response_model=DiscordTicketResponse, status_code=status.HTTP_201_CREATED)
async def create_ticket(
    ticket_data: DiscordTicketCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a new ticket."""
    # Check if discord_ticket_id already exists
    existing = await db.execute(
        select(DiscordTicket).where(
            DiscordTicket.discord_ticket_id == ticket_data.discord_ticket_id
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ticket with this Discord ID already exists"
        )

    # Verify client if provided
    if ticket_data.client_id:
        client_result = await db.execute(
            select(Client).where(Client.id == ticket_data.client_id)
        )
        if not client_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Client not found"
            )

    ticket = DiscordTicket(**ticket_data.model_dump())
    db.add(ticket)
    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.post("/import", response_model=MessageResponse)
async def import_tickets(
    import_data: DiscordTicketImport,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Bulk import tickets from Discord."""
    imported = 0
    skipped = 0

    for ticket_data in import_data.tickets:
        # Check if already exists
        existing = await db.execute(
            select(DiscordTicket).where(
                DiscordTicket.discord_ticket_id == ticket_data.discord_ticket_id
            )
        )
        if existing.scalar_one_or_none():
            skipped += 1
            continue

        ticket = DiscordTicket(**ticket_data.model_dump())
        db.add(ticket)
        imported += 1

    await db.flush()

    return MessageResponse(
        message=f"Imported {imported} tickets, skipped {skipped} duplicates"
    )


@router.patch("/{ticket_id}", response_model=DiscordTicketResponse)
async def update_ticket(
    ticket_id: UUID,
    ticket_data: DiscordTicketUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a ticket."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    update_data = ticket_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(ticket, field, value)

    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.post("/{ticket_id}/close", response_model=DiscordTicketResponse)
async def close_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Close a ticket."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    ticket.status = TicketStatus.CLOSED
    ticket.closed_at = datetime.utcnow()

    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.post("/{ticket_id}/mark-sale", response_model=DiscordTicketResponse)
async def mark_as_sale_opportunity(
    ticket_id: UUID,
    converted: bool = Query(False, description="Mark as converted to sale"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Mark a ticket as a sales opportunity or converted sale."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    ticket.is_sales_opportunity = True
    if converted:
        ticket.converted_to_sale = True

    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.post("/{ticket_id}/link-client", response_model=DiscordTicketResponse)
async def link_ticket_to_client(
    ticket_id: UUID,
    client_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Link a ticket to a client."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    # Verify client exists
    client_result = await db.execute(
        select(Client).where(Client.id == client_id)
    )
    if not client_result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found"
        )

    ticket.client_id = client_id

    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.post("/{ticket_id}/link-member", response_model=DiscordTicketDetailResponse)
async def link_ticket_to_member(
    ticket_id: UUID,
    member_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Link a ticket to a Discord member."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    # Verify member exists
    member_result = await db.execute(
        select(DiscordMember).where(DiscordMember.id == member_id)
    )
    member = member_result.scalar_one_or_none()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found"
        )

    ticket.member_id = member_id

    # If member has a linked client, also link that client to the ticket
    if member.client_id and not ticket.client_id:
        ticket.client_id = member.client_id

    await db.flush()

    # Re-fetch with relationships loaded
    result = await db.execute(
        select(DiscordTicket)
        .options(selectinload(DiscordTicket.client), selectinload(DiscordTicket.member))
        .where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    return ticket


@router.post("/from-channel", response_model=DiscordTicketResponse, status_code=status.HTTP_201_CREATED)
async def create_ticket_from_channel(
    channel_id: str = Query(..., description="Discord channel ID"),
    channel_name: str = Query("", description="Channel name"),
    guild_id: str = Query("", description="Guild ID"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create or flag a ticket from a Discord channel (Move to Tickets)."""
    # Check if ticket already exists for this channel
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.discord_channel_id == channel_id)
    )
    ticket = result.scalar_one_or_none()

    if ticket:
        # Re-open and flag as needs reply
        ticket.needs_reply = True
        if ticket.status in (TicketStatus.RESOLVED, TicketStatus.CLOSED):
            ticket.status = TicketStatus.OPEN
        ticket.last_activity = datetime.utcnow()
    else:
        # Create new ticket from channel
        from uuid import uuid4
        ticket = DiscordTicket(
            id=uuid4(),
            discord_ticket_id=channel_id,
            discord_channel_id=channel_id,
            discord_guild_id=guild_id or None,
            subject=f"Channel: {channel_name or channel_id}",
            category="support",
            status=TicketStatus.OPEN,
            priority=TicketPriority.MEDIUM,
            opened_at=datetime.utcnow(),
            last_activity=datetime.utcnow(),
            needs_reply=True,
        )
        db.add(ticket)

    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.post("/{ticket_id}/move-to-channels", response_model=DiscordTicketResponse)
async def move_ticket_to_channels(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Move a ticket back to channels view (mark as resolved, clear needs_reply)."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    ticket.needs_reply = False
    ticket.status = TicketStatus.RESOLVED

    await db.flush()
    await db.refresh(ticket)
    return ticket


@router.delete("/{ticket_id}", response_model=MessageResponse)
async def delete_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a ticket."""
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found"
        )

    await db.delete(ticket)
    return MessageResponse(message="Ticket deleted successfully")


# ============== Ticket Notes Endpoints ==============


@router.get("/{ticket_id}/notes", response_model=List[TicketNoteResponse])
async def get_ticket_notes(
    ticket_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """List all notes for a ticket."""
    ticket = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = ticket.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    result = await db.execute(
        select(TicketNote)
        .where(TicketNote.ticket_id == ticket_id)
        .order_by(TicketNote.created_at.desc())
    )
    notes = result.scalars().all()
    return [
        TicketNoteResponse(
            id=str(n.id),
            ticket_id=str(n.ticket_id),
            author_name=n.author_name,
            content=n.content,
            is_pinned=n.is_pinned,
            created_at=n.created_at,
            updated_at=n.updated_at,
        )
        for n in notes
    ]


@router.post("/{ticket_id}/notes", response_model=TicketNoteResponse, status_code=status.HTTP_201_CREATED)
async def create_ticket_note(
    ticket_id: str,
    data: TicketNoteCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Create a note on a ticket."""
    from uuid import uuid4

    ticket = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == ticket_id)
    )
    ticket = ticket.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    note = TicketNote(
        id=uuid4(),
        ticket_id=UUID(ticket_id),
        author_name=current_user.name or current_user.email,
        content=data.content,
        is_pinned=data.is_pinned,
    )
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return TicketNoteResponse(
        id=str(note.id),
        ticket_id=str(note.ticket_id),
        author_name=note.author_name,
        content=note.content,
        is_pinned=note.is_pinned,
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


@router.patch("/{ticket_id}/notes/{note_id}", response_model=TicketNoteResponse)
async def update_ticket_note(
    ticket_id: str,
    note_id: str,
    data: TicketNoteUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Update a note on a ticket."""
    result = await db.execute(
        select(TicketNote).where(
            and_(TicketNote.id == note_id, TicketNote.ticket_id == ticket_id)
        )
    )
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    if data.content is not None:
        note.content = data.content
    if data.is_pinned is not None:
        note.is_pinned = data.is_pinned

    await db.commit()
    await db.refresh(note)
    return TicketNoteResponse(
        id=str(note.id),
        ticket_id=str(note.ticket_id),
        author_name=note.author_name,
        content=note.content,
        is_pinned=note.is_pinned,
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


@router.delete("/{ticket_id}/notes/{note_id}")
async def delete_ticket_note(
    ticket_id: str,
    note_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Delete a note from a ticket."""
    result = await db.execute(
        select(TicketNote).where(
            and_(TicketNote.id == note_id, TicketNote.ticket_id == ticket_id)
        )
    )
    note = result.scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    await db.delete(note)
    await db.commit()
    return {"status": "success", "message": "Note deleted"}
