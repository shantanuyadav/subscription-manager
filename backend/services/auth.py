"""Authentication service for JWT and password handling."""

from datetime import datetime, timedelta
from typing import Optional, Tuple
from uuid import UUID

from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from models.user import User
from schemas.auth import TokenResponse, TokenPayload


# Password hashing context
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Token types
ACCESS_TOKEN = "access"
REFRESH_TOKEN = "refresh"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Hash a password."""
    return pwd_context.hash(password)


def create_access_token(
    subject: str | UUID,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create JWT access token."""
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(
            minutes=settings.access_token_expire_minutes
        )

    to_encode = {
        "sub": str(subject),
        "exp": expire,
        "iat": datetime.utcnow(),
        "type": ACCESS_TOKEN,
    }
    return jwt.encode(to_encode, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_refresh_token(
    subject: str | UUID,
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create JWT refresh token."""
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(days=settings.refresh_token_expire_days)

    to_encode = {
        "sub": str(subject),
        "exp": expire,
        "iat": datetime.utcnow(),
        "type": REFRESH_TOKEN,
    }
    return jwt.encode(to_encode, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_tokens(user_id: str | UUID) -> TokenResponse:
    """Create both access and refresh tokens."""
    access_token = create_access_token(user_id)
    refresh_token = create_refresh_token(user_id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=settings.access_token_expire_minutes * 60,
    )


def decode_token(token: str) -> Optional[TokenPayload]:
    """Decode and validate JWT token."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        return TokenPayload(
            sub=payload.get("sub"),
            exp=datetime.fromtimestamp(payload.get("exp")),
            iat=datetime.fromtimestamp(payload.get("iat")),
            type=payload.get("type", ACCESS_TOKEN),
        )
    except JWTError:
        return None


def verify_access_token(token: str) -> Optional[str]:
    """Verify access token and return user ID."""
    payload = decode_token(token)
    if payload is None:
        return None
    if payload.type != ACCESS_TOKEN:
        return None
    if payload.exp < datetime.utcnow():
        return None
    return payload.sub


def verify_refresh_token(token: str) -> Optional[str]:
    """Verify refresh token and return user ID."""
    payload = decode_token(token)
    if payload is None:
        return None
    if payload.type != REFRESH_TOKEN:
        return None
    if payload.exp < datetime.utcnow():
        return None
    return payload.sub


class AuthService:
    """Service class for authentication operations."""

    def __init__(self, db: AsyncSession):
        """Initialize with database session."""
        self.db = db

    async def authenticate(
        self,
        email: str,
        password: str,
    ) -> Optional[User]:
        """Authenticate user by email and password."""
        from services.user import UserService

        user_service = UserService(self.db)
        user = await user_service.get_by_email(email)

        if not user:
            return None
        if not verify_password(password, user.hashed_password):
            return None
        if not user.is_active:
            return None

        # Update last login
        await user_service.update_last_login(user)

        return user

    async def refresh_tokens(self, refresh_token: str) -> Optional[TokenResponse]:
        """Refresh access token using refresh token."""
        from services.user import UserService

        user_id = verify_refresh_token(refresh_token)
        if not user_id:
            return None

        user_service = UserService(self.db)
        user = await user_service.get_by_id(UUID(user_id))

        if not user or not user.is_active:
            return None

        return create_tokens(user.id)

    def create_tokens_for_user(self, user: User) -> TokenResponse:
        """Create tokens for authenticated user."""
        return create_tokens(user.id)
