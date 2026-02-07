"""Database seeding script for initial data."""

import asyncio
import sys

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from database import async_session_factory, init_db
from models.user import User
from services.auth import get_password_hash


async def seed_admin_user(session: AsyncSession) -> None:
    """Create default admin user if it doesn't exist."""
    result = await session.execute(
        select(User).where(User.email == settings.admin_email)
    )
    existing = result.scalar_one_or_none()

    if existing:
        print(f"Admin user already exists: {settings.admin_email}")
        return

    admin = User(
        email=settings.admin_email,
        hashed_password=get_password_hash(settings.admin_password),
        name="Administrator",
        is_active=True,
        is_admin=True,
    )
    session.add(admin)
    await session.flush()
    print(f"Created admin user: {settings.admin_email}")


async def seed_database() -> None:
    """Run all database seeders."""
    print("Starting database seeding...")

    async with async_session_factory() as session:
        try:
            await seed_admin_user(session)
            await session.commit()
            print("Database seeding completed successfully!")
        except Exception as e:
            await session.rollback()
            print(f"Error during seeding: {e}")
            raise


async def main() -> None:
    """Main entry point."""
    # Initialize tables first (for development)
    if "--init" in sys.argv:
        print("Initializing database tables...")
        await init_db()
        print("Tables created!")

    await seed_database()


if __name__ == "__main__":
    asyncio.run(main())
