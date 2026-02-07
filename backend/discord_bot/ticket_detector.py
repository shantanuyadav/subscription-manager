"""
Ticket Detection for Ticket Tool and other ticket bots.

Provides detection logic for identifying ticket channels based on:
- Channel name patterns (ticket-*, support-*)
- Category names (Tickets, Support, etc.)
- Ticket bot presence
"""

import re
from typing import Optional, List, Set
import discord


class TicketDetector:
    """
    Detect ticket channels from various ticket bots.

    Primary support for Ticket Tool, with fallbacks for other bots.
    """

    # Known Ticket Tool patterns
    TICKET_TOOL_PATTERNS = [
        r"^ticket-\d+$",          # ticket-1234
        r"^ticket-[a-z0-9]+$",    # ticket-abc123
        r"^[\w]+-ticket-\d+$",    # support-ticket-1234
    ]

    # General ticket patterns
    GENERAL_PATTERNS = [
        r"^ticket-",              # Any channel starting with ticket-
        r"^support-",             # Support channels
        r"-ticket$",              # Channels ending with -ticket
        r"^closed-",              # Closed tickets (often renamed)
    ]

    # Category names that typically contain tickets
    TICKET_CATEGORIES = [
        "tickets",
        "support",
        "support tickets",
        "open tickets",
        "closed tickets",
        "ticket archive",
        "archived tickets",
    ]

    # Known ticket bot IDs
    TICKET_BOT_IDS = {
        "557628352828014614": "Ticket Tool",
        "508391840525975553": "TicketBot",
        "805481965527048232": "TicketsBot",
    }

    def __init__(self, custom_prefix: str = "ticket-", custom_category_ids: Optional[List[str]] = None):
        """
        Initialize ticket detector.

        Args:
            custom_prefix: Custom channel prefix to look for
            custom_category_ids: Specific category IDs to monitor
        """
        self.custom_prefix = custom_prefix
        self.custom_category_ids = set(custom_category_ids or [])
        self._staff_role_ids: Set[str] = set()

    def set_staff_roles(self, role_ids: List[str]) -> None:
        """Set the staff role IDs for staff detection."""
        self._staff_role_ids = set(role_ids)

    def is_ticket_channel(self, channel: discord.TextChannel) -> bool:
        """
        Check if a channel is a ticket channel.

        Args:
            channel: Discord text channel to check

        Returns:
            True if the channel appears to be a ticket
        """
        # Check custom category IDs first
        if channel.category and str(channel.category.id) in self.custom_category_ids:
            return True

        # Check category name
        if channel.category:
            category_name = channel.category.name.lower().strip()
            if any(ticket_cat in category_name for ticket_cat in self.TICKET_CATEGORIES):
                return True

        # Check channel name against patterns
        channel_name = channel.name.lower()

        # Custom prefix check
        if self.custom_prefix and channel_name.startswith(self.custom_prefix.lower()):
            return True

        # Ticket Tool specific patterns
        for pattern in self.TICKET_TOOL_PATTERNS:
            if re.match(pattern, channel_name):
                return True

        # General patterns
        for pattern in self.GENERAL_PATTERNS:
            if re.search(pattern, channel_name):
                return True

        return False

    def is_ticket_closed(self, channel: discord.TextChannel) -> bool:
        """
        Check if a ticket channel appears to be closed.

        Args:
            channel: Discord text channel to check

        Returns:
            True if the ticket appears to be closed
        """
        channel_name = channel.name.lower()

        # Common closed ticket patterns
        if channel_name.startswith("closed-"):
            return True

        if "-closed" in channel_name:
            return True

        # Check if in closed/archive category
        if channel.category:
            category_name = channel.category.name.lower()
            if "closed" in category_name or "archive" in category_name:
                return True

        return False

    def extract_ticket_number(self, channel: discord.TextChannel) -> Optional[str]:
        """
        Extract ticket number/ID from channel name.

        Args:
            channel: Discord text channel

        Returns:
            Ticket number/ID if found, None otherwise
        """
        channel_name = channel.name.lower()

        # Try to extract number from ticket-1234 pattern
        match = re.search(r"ticket-(\d+)", channel_name)
        if match:
            return match.group(1)

        # Try alphanumeric ID
        match = re.search(r"ticket-([a-z0-9]+)", channel_name)
        if match:
            return match.group(1)

        # Fall back to full channel name
        return channel_name

    def is_staff_member(self, member: discord.Member) -> bool:
        """
        Check if a member is staff based on roles.

        Args:
            member: Discord member to check

        Returns:
            True if member has a staff role
        """
        if not self._staff_role_ids:
            # No staff roles configured, use permission-based detection
            return member.guild_permissions.manage_channels or \
                   member.guild_permissions.administrator or \
                   member.guild_permissions.manage_messages

        # Check against configured staff roles
        member_role_ids = {str(role.id) for role in member.roles}
        return bool(member_role_ids & self._staff_role_ids)

    def detect_ticket_bot(self, guild: discord.Guild) -> Optional[str]:
        """
        Detect which ticket bot is being used in the guild.

        Args:
            guild: Discord guild to check

        Returns:
            Name of the detected ticket bot, or None
        """
        for member in guild.members:
            if member.bot and str(member.id) in self.TICKET_BOT_IDS:
                return self.TICKET_BOT_IDS[str(member.id)]

        return None

    def get_ticket_category(self, channel: discord.TextChannel) -> Optional[str]:
        """
        Get a category/type for the ticket based on its properties.

        Args:
            channel: Discord text channel

        Returns:
            Category string (e.g., 'support', 'sales', 'general')
        """
        channel_name = channel.name.lower()
        category_name = channel.category.name.lower() if channel.category else ""

        # Detect from channel name
        if "support" in channel_name or "support" in category_name:
            return "support"
        if "sales" in channel_name or "sales" in category_name:
            return "sales"
        if "billing" in channel_name or "billing" in category_name:
            return "billing"
        if "technical" in channel_name or "tech" in category_name:
            return "technical"

        return "general"
