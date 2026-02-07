"""User service for business logic."""

from datetime import datetime
from typing import Optional, List
from uuid import UUID

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from models.user import User
from schemas.user import UserCreate, UserUpdate, UserAdminUpdate
from services.auth import get_password_hash


class UserService:
    """Service class for user operations."""

    def __init__(self, db: AsyncSession):
        """Initialize with database session."""
        self.db = db

    async def get_by_id(self, user_id: UUID) -> Optional[User]:
        """Get user by ID."""
        result = await self.db.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> Optional[User]:
        """Get user by email address."""
        result = await self.db.execute(
            select(User).where(User.email == email.lower())
        )
        return result.scalar_one_or_none()

    async def get_all(
        self,
        *,
        skip: int = 0,
        limit: int = 100,
        is_active: Optional[bool] = None,
    ) -> List[User]:
        """Get all users with optional filtering."""
        query = select(User)

        if is_active is not None:
            query = query.where(User.is_active == is_active)

        query = query.order_by(User.created_at.desc())
        query = query.offset(skip).limit(limit)

        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_count(self, *, is_active: Optional[bool] = None) -> int:
        """Get total user count."""
        query = select(func.count(User.id))

        if is_active is not None:
            query = query.where(User.is_active == is_active)

        result = await self.db.execute(query)
        return result.scalar_one()

    async def create(self, data: UserCreate) -> User:
        """Create a new user."""
        user = User(
            email=data.email.lower(),
            name=data.name,
            hashed_password=get_password_hash(data.password),
            is_active=True,
            is_admin=False,
        )
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def update(self, user: User, data: UserUpdate) -> User:
        """Update user profile."""
        update_data = data.model_dump(exclude_unset=True)

        if "email" in update_data:
            update_data["email"] = update_data["email"].lower()

        for field, value in update_data.items():
            setattr(user, field, value)

        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def admin_update(self, user: User, data: UserAdminUpdate) -> User:
        """Admin update of user (can change is_active, is_admin)."""
        update_data = data.model_dump(exclude_unset=True)

        if "email" in update_data:
            update_data["email"] = update_data["email"].lower()

        for field, value in update_data.items():
            setattr(user, field, value)

        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def update_password(self, user: User, new_password: str) -> User:
        """Update user password."""
        user.hashed_password = get_password_hash(new_password)
        await self.db.flush()
        return user

    async def update_last_login(self, user: User) -> User:
        """Update user's last login timestamp."""
        user.last_login = datetime.utcnow()
        await self.db.flush()
        return user

    async def deactivate(self, user: User) -> User:
        """Deactivate a user account."""
        user.is_active = False
        await self.db.flush()
        return user

    async def activate(self, user: User) -> User:
        """Activate a user account."""
        user.is_active = True
        await self.db.flush()
        return user

    async def delete(self, user: User) -> None:
        """Delete a user (hard delete)."""
        await self.db.delete(user)
        await self.db.flush()

    async def email_exists(self, email: str, exclude_id: Optional[UUID] = None) -> bool:
        """Check if email already exists."""
        query = select(User.id).where(User.email == email.lower())

        if exclude_id:
            query = query.where(User.id != exclude_id)

        result = await self.db.execute(query)
        return result.scalar_one_or_none() is not None
