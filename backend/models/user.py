"""User model for authentication."""

from datetime import datetime
from typing import Optional
from uuid import UUID

from sqlalchemy import String, Boolean, Index
from sqlalchemy.orm import Mapped, mapped_column

from database import Base, TimestampMixin, UUIDMixin


class User(UUIDMixin, TimestampMixin, Base):
    """
    User model for authentication and authorization.

    Attributes:
        id: Unique identifier (UUID)
        email: User's email address (unique, indexed)
        hashed_password: Bcrypt hashed password
        name: User's display name (optional)
        is_active: Whether the user account is active
        is_admin: Whether the user has admin privileges
        last_login: Timestamp of last successful login
        created_at: When the user was created
        updated_at: When the user was last updated
    """

    __tablename__ = "users"

    # Table indexes
    __table_args__ = (
        Index("ix_users_email_active", "email", "is_active"),
    )

    # Fields
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )
    hashed_password: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    name: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )
    is_admin: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    last_login: Mapped[Optional[datetime]] = mapped_column(
        nullable=True,
    )

    def __repr__(self) -> str:
        return f"<User {self.email}>"

    @property
    def is_authenticated(self) -> bool:
        """Check if user is authenticated (active)."""
        return self.is_active
