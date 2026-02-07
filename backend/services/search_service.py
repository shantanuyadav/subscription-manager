"""
Search Service for Ticket Messages.

Provides full-text search capabilities using PostgreSQL's built-in
text search functionality.
"""

import logging
from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime, date

from sqlalchemy import select, func, text, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from models import TicketMessage, DiscordTicket, Client

logger = logging.getLogger(__name__)


class SearchResult:
    """Search result with context."""

    def __init__(
        self,
        message: TicketMessage,
        ticket: Optional[DiscordTicket] = None,
        relevance: float = 0.0,
        highlight: str = ""
    ):
        self.message = message
        self.ticket = ticket
        self.relevance = relevance
        self.highlight = highlight

    def to_dict(self) -> dict:
        """Convert to dictionary."""
        return {
            "message_id": str(self.message.id),
            "discord_message_id": self.message.discord_message_id,
            "content": self.message.content,
            "author_username": self.message.author_username,
            "author_avatar": self.message.author_avatar,
            "is_staff": self.message.is_staff,
            "sent_at": self.message.sent_at.isoformat(),
            "ticket_id": str(self.message.ticket_id),
            "ticket_subject": self.ticket.subject if self.ticket else None,
            "ticket_status": self.ticket.status.value if self.ticket else None,
            "relevance": self.relevance,
            "highlight": self.highlight,
        }


class SearchService:
    """
    Service for searching ticket messages.
    """

    def __init__(self, db: AsyncSession):
        """
        Initialize search service.

        Args:
            db: Database session
        """
        self.db = db

    async def search_messages(
        self,
        query: str,
        ticket_id: Optional[UUID] = None,
        client_id: Optional[UUID] = None,
        author_discord_id: Optional[str] = None,
        is_staff: Optional[bool] = None,
        date_from: Optional[date] = None,
        date_to: Optional[date] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[SearchResult]:
        """
        Search messages using full-text search.

        Args:
            query: Search query string
            ticket_id: Filter by specific ticket
            client_id: Filter by client (their tickets)
            author_discord_id: Filter by message author
            is_staff: Filter by staff/customer messages
            date_from: Filter from date
            date_to: Filter to date
            limit: Max results
            offset: Pagination offset

        Returns:
            List of search results
        """
        try:
            # Build base query with full-text search
            # Using plainto_tsquery for simple word matching
            search_query = func.plainto_tsquery('english', query)

            # Build conditions
            conditions = [
                TicketMessage.search_vector.op('@@')(search_query)
            ]

            if ticket_id:
                conditions.append(TicketMessage.ticket_id == ticket_id)

            if author_discord_id:
                conditions.append(TicketMessage.author_discord_id == author_discord_id)

            if is_staff is not None:
                conditions.append(TicketMessage.is_staff == is_staff)

            if date_from:
                conditions.append(TicketMessage.sent_at >= datetime.combine(date_from, datetime.min.time()))

            if date_to:
                conditions.append(TicketMessage.sent_at <= datetime.combine(date_to, datetime.max.time()))

            # Build the query
            stmt = (
                select(
                    TicketMessage,
                    DiscordTicket,
                    func.ts_rank(TicketMessage.search_vector, search_query).label('rank'),
                    func.ts_headline(
                        'english',
                        TicketMessage.content,
                        search_query,
                        'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=20'
                    ).label('highlight')
                )
                .join(DiscordTicket, TicketMessage.ticket_id == DiscordTicket.id)
                .where(and_(*conditions))
                .order_by(text('rank DESC'))
                .limit(limit)
                .offset(offset)
            )

            # Filter by client if specified
            if client_id:
                stmt = stmt.where(DiscordTicket.client_id == client_id)

            result = await self.db.execute(stmt)
            rows = result.all()

            return [
                SearchResult(
                    message=row.TicketMessage,
                    ticket=row.DiscordTicket,
                    relevance=float(row.rank) if row.rank else 0.0,
                    highlight=row.highlight or ""
                )
                for row in rows
            ]

        except Exception as e:
            logger.error(f"Search error: {e}")
            # Fallback to simple LIKE search
            return await self._simple_search(query, ticket_id, limit, offset)

    async def _simple_search(
        self,
        query: str,
        ticket_id: Optional[UUID] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[SearchResult]:
        """
        Fallback simple search using LIKE.

        Args:
            query: Search query
            ticket_id: Optional ticket filter
            limit: Max results
            offset: Pagination offset

        Returns:
            List of search results
        """
        conditions = [
            TicketMessage.content.ilike(f"%{query}%")
        ]

        if ticket_id:
            conditions.append(TicketMessage.ticket_id == ticket_id)

        stmt = (
            select(TicketMessage, DiscordTicket)
            .join(DiscordTicket, TicketMessage.ticket_id == DiscordTicket.id)
            .where(and_(*conditions))
            .order_by(TicketMessage.sent_at.desc())
            .limit(limit)
            .offset(offset)
        )

        result = await self.db.execute(stmt)
        rows = result.all()

        return [
            SearchResult(
                message=row.TicketMessage,
                ticket=row.DiscordTicket,
                relevance=1.0,
                highlight=row.TicketMessage.content[:200]
            )
            for row in rows
        ]

    async def search_tickets(
        self,
        query: str,
        status: Optional[str] = None,
        category: Optional[str] = None,
        client_id: Optional[UUID] = None,
        limit: int = 20,
        offset: int = 0
    ) -> List[Dict[str, Any]]:
        """
        Search tickets by subject, description, or message content.

        Args:
            query: Search query
            status: Filter by status
            category: Filter by category
            client_id: Filter by client
            limit: Max results
            offset: Pagination offset

        Returns:
            List of ticket matches
        """
        # Search in ticket fields
        ticket_conditions = [
            or_(
                DiscordTicket.subject.ilike(f"%{query}%"),
                DiscordTicket.description.ilike(f"%{query}%"),
                DiscordTicket.creator_username.ilike(f"%{query}%"),
            )
        ]

        if status:
            ticket_conditions.append(DiscordTicket.status == status)

        if category:
            ticket_conditions.append(DiscordTicket.category == category)

        if client_id:
            ticket_conditions.append(DiscordTicket.client_id == client_id)

        stmt = (
            select(DiscordTicket)
            .where(and_(*ticket_conditions))
            .order_by(DiscordTicket.last_activity.desc())
            .limit(limit)
            .offset(offset)
        )

        result = await self.db.execute(stmt)
        tickets = result.scalars().all()

        return [
            {
                "id": str(t.id),
                "discord_ticket_id": t.discord_ticket_id,
                "subject": t.subject,
                "status": t.status.value,
                "category": t.category,
                "creator_username": t.creator_username,
                "messages_count": t.messages_count,
                "last_activity": t.last_activity.isoformat(),
            }
            for t in tickets
        ]

    async def get_search_suggestions(
        self,
        partial_query: str,
        limit: int = 10
    ) -> List[str]:
        """
        Get search suggestions based on partial query.

        Args:
            partial_query: Partial search string
            limit: Max suggestions

        Returns:
            List of suggested search terms
        """
        # Get common words from recent messages
        stmt = (
            select(TicketMessage.content)
            .where(TicketMessage.content.ilike(f"%{partial_query}%"))
            .order_by(TicketMessage.sent_at.desc())
            .limit(100)
        )

        result = await self.db.execute(stmt)
        contents = result.scalars().all()

        # Extract matching words
        suggestions = set()
        query_lower = partial_query.lower()

        for content in contents:
            words = content.lower().split()
            for word in words:
                if word.startswith(query_lower) and len(word) > len(query_lower):
                    suggestions.add(word)
                    if len(suggestions) >= limit:
                        return list(suggestions)

        return list(suggestions)

    async def get_message_count(
        self,
        query: str,
        ticket_id: Optional[UUID] = None
    ) -> int:
        """
        Get total count of matching messages.

        Args:
            query: Search query
            ticket_id: Optional ticket filter

        Returns:
            Count of matching messages
        """
        try:
            search_query = func.plainto_tsquery('english', query)

            conditions = [
                TicketMessage.search_vector.op('@@')(search_query)
            ]

            if ticket_id:
                conditions.append(TicketMessage.ticket_id == ticket_id)

            stmt = select(func.count(TicketMessage.id)).where(and_(*conditions))
            result = await self.db.execute(stmt)
            return result.scalar() or 0

        except Exception:
            # Fallback
            conditions = [TicketMessage.content.ilike(f"%{query}%")]
            if ticket_id:
                conditions.append(TicketMessage.ticket_id == ticket_id)

            stmt = select(func.count(TicketMessage.id)).where(and_(*conditions))
            result = await self.db.execute(stmt)
            return result.scalar() or 0
