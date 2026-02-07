"""Authentication schemas."""

from datetime import datetime
from typing import Optional

from pydantic import EmailStr, Field

from .base import BaseSchema
from .user import UserResponse


class LoginRequest(BaseSchema):
    """Schema for login request (JSON body)."""

    email: EmailStr = Field(..., description="User's email address")
    password: str = Field(..., description="User's password")


class TokenResponse(BaseSchema):
    """Schema for token response."""

    access_token: str = Field(..., description="JWT access token")
    refresh_token: str = Field(..., description="JWT refresh token")
    token_type: str = Field(default="bearer", description="Token type")
    expires_in: int = Field(..., description="Token expiration time in seconds")


class TokenPayload(BaseSchema):
    """Schema for JWT token payload."""

    sub: str = Field(..., description="Subject (user ID)")
    exp: datetime = Field(..., description="Expiration time")
    iat: datetime = Field(..., description="Issued at time")
    type: str = Field(..., description="Token type (access/refresh)")


class RefreshTokenRequest(BaseSchema):
    """Schema for token refresh request."""

    refresh_token: str = Field(..., description="Refresh token")


class AuthResponse(BaseSchema):
    """Schema for authentication response with user info."""

    user: UserResponse
    tokens: TokenResponse


class PasswordResetRequest(BaseSchema):
    """Schema for password reset request."""

    email: EmailStr = Field(..., description="User's email address")


class PasswordResetConfirm(BaseSchema):
    """Schema for confirming password reset."""

    token: str = Field(..., description="Password reset token")
    new_password: str = Field(
        ...,
        min_length=8,
        max_length=128,
        description="New password",
    )
