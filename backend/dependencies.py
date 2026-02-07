"""FastAPI dependencies for authentication and database access."""

from typing import AsyncGenerator, Optional
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from database import async_session_factory
from models.user import User
from services.auth import verify_access_token
from services.user import UserService


# OAuth2 scheme for token extraction
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    Dependency to get database session.

    Provides a database session that auto-commits on success
    and rolls back on exception.

    Usage:
        @router.get("/")
        async def endpoint(db: AsyncSession = Depends(get_db)):
            ...
    """
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """
    Get current user if authenticated, None otherwise.

    Use this when authentication is optional.
    """
    if not token:
        return None

    user_id = verify_access_token(token)
    if not user_id:
        return None

    user_service = UserService(db)
    user = await user_service.get_by_id(UUID(user_id))

    if not user or not user.is_active:
        return None

    return user


async def get_current_user(
    user: Optional[User] = Depends(get_current_user_optional),
) -> User:
    """
    Get current authenticated user.

    Raises HTTPException 401 if not authenticated.

    Usage:
        @router.get("/me")
        async def get_me(current_user: User = Depends(get_current_user)):
            return current_user
    """
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """
    Get current authenticated and active user.

    Raises HTTPException 403 if user is inactive.
    """
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )
    return current_user


async def get_current_admin_user(
    current_user: User = Depends(get_current_active_user),
) -> User:
    """
    Get current authenticated admin user.

    Raises HTTPException 403 if user is not admin.

    Usage:
        @router.get("/admin/users")
        async def list_users(admin: User = Depends(get_current_admin_user)):
            ...
    """
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user


class UserServiceDep:
    """Dependency class for UserService."""

    def __init__(self, db: AsyncSession = Depends(get_db)):
        self.service = UserService(db)


class AuthServiceDep:
    """Dependency class for AuthService."""

    def __init__(self, db: AsyncSession = Depends(get_db)):
        from services.auth import AuthService
        self.service = AuthService(db)


class ContactServiceDep:
    """Dependency class for ContactService."""

    def __init__(self, db: AsyncSession = Depends(get_db)):
        from services.contact import ContactService
        self.service = ContactService(db)


class NewsletterServiceDep:
    """Dependency class for NewsletterService."""

    def __init__(self, db: AsyncSession = Depends(get_db)):
        from services.contact import NewsletterService
        self.service = NewsletterService(db)
