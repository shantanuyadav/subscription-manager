"""
AI Service for Ticket Summarization using Google Gemini.

Provides AI-powered features:
- Ticket conversation summarization
- Key issue extraction
- Resolution detection
"""

import logging
from typing import List, Optional
from datetime import datetime

import google.generativeai as genai
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import DiscordTicket, TicketMessage, DiscordBotSettings

logger = logging.getLogger(__name__)


class AIService:
    """
    AI Service using Google Gemini for ticket analysis.
    """

    def __init__(self, api_key: Optional[str] = None):
        """
        Initialize AI service.

        Args:
            api_key: Gemini API key (optional, can be set later)
        """
        self.api_key = api_key
        self.model = None
        self._initialized = False

    def configure(self, api_key: str) -> None:
        """
        Configure the Gemini API.

        Args:
            api_key: Gemini API key
        """
        if not api_key:
            logger.warning("No Gemini API key provided")
            return

        try:
            genai.configure(api_key=api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
            self.api_key = api_key
            self._initialized = True
            logger.info("Gemini AI service initialized")
        except Exception as e:
            logger.error(f"Failed to initialize Gemini: {e}")
            self._initialized = False

    @property
    def is_available(self) -> bool:
        """Check if AI service is available."""
        return self._initialized and self.model is not None

    def _format_messages_for_prompt(self, messages: List[TicketMessage]) -> str:
        """
        Format messages into a conversation string for the AI.

        Args:
            messages: List of ticket messages

        Returns:
            Formatted conversation string
        """
        conversation_lines = []

        for msg in sorted(messages, key=lambda m: m.sent_at):
            # Skip empty messages
            if not msg.content.strip():
                continue

            # Format timestamp
            timestamp = msg.sent_at.strftime("%Y-%m-%d %H:%M")

            # Identify speaker type
            speaker_type = "Staff" if msg.is_staff else "Customer"
            if msg.is_bot:
                speaker_type = "Bot"

            # Format the message
            line = f"[{timestamp}] {speaker_type} ({msg.author_username}): {msg.content}"
            conversation_lines.append(line)

        return "\n".join(conversation_lines)

    async def summarize_ticket(
        self,
        ticket: DiscordTicket,
        messages: List[TicketMessage]
    ) -> Optional[str]:
        """
        Generate an AI summary of a ticket conversation.

        Args:
            ticket: The ticket record
            messages: List of ticket messages

        Returns:
            AI-generated summary or None if failed
        """
        if not self.is_available:
            logger.warning("AI service not available for summarization")
            return None

        if not messages:
            return "No messages to summarize."

        try:
            conversation = self._format_messages_for_prompt(messages)

            prompt = f"""Analyze this support ticket conversation and provide a concise summary.

**Ticket Info:**
- Ticket ID: {ticket.discord_ticket_id}
- Category: {ticket.category}
- Status: {ticket.status.value}

**Conversation:**
{conversation}

**Please provide:**
1. **Issue Summary** (1-2 sentences): What was the customer's problem or request?
2. **Resolution** (1-2 sentences): How was it resolved, or what's the current status?
3. **Key Points**: Bullet points of important details mentioned
4. **Follow-up Needed**: Yes/No and brief explanation if yes

Keep the response concise and professional."""

            response = await self.model.generate_content_async(prompt)
            return response.text

        except Exception as e:
            logger.error(f"Error generating summary: {e}")
            return None

    async def extract_key_issues(
        self,
        messages: List[TicketMessage]
    ) -> Optional[List[str]]:
        """
        Extract key issues/topics from ticket messages.

        Args:
            messages: List of ticket messages

        Returns:
            List of key issues or None
        """
        if not self.is_available:
            return None

        if not messages:
            return []

        try:
            conversation = self._format_messages_for_prompt(messages)

            prompt = f"""From this support conversation, extract the main issues or topics discussed.
Return ONLY a JSON array of strings, each being a brief issue description.
Example: ["Account access problem", "Billing question", "Feature request"]

Conversation:
{conversation}

JSON array of issues:"""

            response = await self.model.generate_content_async(prompt)
            text = response.text.strip()

            # Try to parse as JSON
            import json
            # Clean up the response
            if text.startswith("```"):
                text = text.split("```")[1]
                if text.startswith("json"):
                    text = text[4:]

            return json.loads(text)

        except Exception as e:
            logger.error(f"Error extracting issues: {e}")
            return None

    async def detect_sentiment(
        self,
        messages: List[TicketMessage]
    ) -> Optional[dict]:
        """
        Analyze the sentiment of a ticket conversation.

        Args:
            messages: List of ticket messages

        Returns:
            Dict with sentiment analysis or None
        """
        if not self.is_available:
            return None

        if not messages:
            return {"overall": "neutral", "customer_satisfaction": "unknown"}

        try:
            # Focus on customer messages for sentiment
            customer_messages = [m for m in messages if not m.is_staff and not m.is_bot]
            conversation = self._format_messages_for_prompt(customer_messages)

            prompt = f"""Analyze the customer's sentiment in this support conversation.
Return a JSON object with:
- "overall": one of "positive", "negative", "neutral", "frustrated", "satisfied"
- "customer_satisfaction": one of "satisfied", "unsatisfied", "neutral", "unknown"
- "escalation_risk": one of "low", "medium", "high"
- "notes": brief explanation

Customer messages:
{conversation}

JSON response:"""

            response = await self.model.generate_content_async(prompt)
            text = response.text.strip()

            # Parse JSON
            import json
            if text.startswith("```"):
                text = text.split("```")[1]
                if text.startswith("json"):
                    text = text[4:]

            return json.loads(text)

        except Exception as e:
            logger.error(f"Error analyzing sentiment: {e}")
            return None

    async def suggest_response(
        self,
        messages: List[TicketMessage],
        context: Optional[str] = None
    ) -> Optional[str]:
        """
        Suggest a response for the support staff.

        Args:
            messages: List of ticket messages
            context: Additional context (e.g., product info)

        Returns:
            Suggested response or None
        """
        if not self.is_available:
            return None

        if not messages:
            return None

        try:
            conversation = self._format_messages_for_prompt(messages)

            prompt = f"""Based on this support conversation, suggest a helpful response for the support staff.

Conversation:
{conversation}

{f'Additional context: {context}' if context else ''}

Write a professional, helpful response that addresses the customer's needs. Keep it concise."""

            response = await self.model.generate_content_async(prompt)
            return response.text

        except Exception as e:
            logger.error(f"Error generating response suggestion: {e}")
            return None


async def get_ai_service(db: AsyncSession) -> AIService:
    """
    Get configured AI service instance.

    Args:
        db: Database session

    Returns:
        Configured AIService instance
    """
    service = AIService()

    # Try to get API key from bot settings
    result = await db.execute(select(DiscordBotSettings).limit(1))
    settings = result.scalar_one_or_none()

    if settings and settings.default_gemini_api_key:
        service.configure(settings.default_gemini_api_key)

    return service


async def summarize_ticket_and_save(
    db: AsyncSession,
    ticket_id: str,
    api_key: Optional[str] = None
) -> Optional[str]:
    """
    Generate and save summary for a ticket.

    Args:
        db: Database session
        ticket_id: Ticket ID (UUID)
        api_key: Optional Gemini API key override

    Returns:
        Generated summary or None
    """
    from uuid import UUID

    # Get ticket
    result = await db.execute(
        select(DiscordTicket).where(DiscordTicket.id == UUID(ticket_id))
    )
    ticket = result.scalar_one_or_none()

    if not ticket:
        return None

    # Get messages
    result = await db.execute(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket.id)
        .order_by(TicketMessage.sent_at)
    )
    messages = result.scalars().all()

    # Get AI service
    service = AIService()
    if api_key:
        service.configure(api_key)
    else:
        service = await get_ai_service(db)

    if not service.is_available:
        return None

    # Generate summary
    summary = await service.summarize_ticket(ticket, messages)

    if summary:
        ticket.ai_summary = summary
        ticket.summary_generated_at = datetime.utcnow()
        await db.commit()

    return summary
