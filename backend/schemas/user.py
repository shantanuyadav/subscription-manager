"""User schemas for request/response validation."""

from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import EmailStr, Field, field_validator

from .base import BaseSchema, TimestampSchema, UUIDSchema


class UserBase(BaseSchema):
    """Base user schema with common fields."""

    email: EmailStr = Field(..., description="User's email address")
    name: Optional[str] = Field(None, max_length=255, description="User's display name")


class UserCreate(UserBase):
    """Schema for user registration."""

    password: str = Field(
        ...,
        min_length=8,
        max_length=128,
        description="Password (8-128 characters)",
    )

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        """Validate password strength."""
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain at least one lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v


class UserUpdate(BaseSchema):
    """Schema for updating user profile."""

    name: Optional[str] = Field(None, max_length=255)
    email: Optional[EmailStr] = None


class UserPasswordUpdate(BaseSchema):
    """Schema for password change."""

    current_password: str = Field(..., description="Current password")
    new_password: str = Field(
        ...,
        min_length=8,
        max_length=128,
        description="New password",
    )

    @field_validator("new_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        """Validate password strength."""
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain at least one lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v


class UserResponse(UUIDSchema, TimestampSchema):
    """Schema for user response (public info)."""

    email: EmailStr
    name: Optional[str] = None
    is_active: bool
    is_admin: bool
    last_login: Optional[datetime] = None


class UserListResponse(UUIDSchema):
    """Schema for user in list views (minimal info)."""

    email: EmailStr
    name: Optional[str] = None
    is_active: bool
    is_admin: bool
    created_at: datetime


class UserAdminUpdate(BaseSchema):
    """Schema for admin updating user."""

    name: Optional[str] = Field(None, max_length=255)
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    is_admin: Optional[bool] = None
