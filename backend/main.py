"""Main FastAPI application for Discord Ticket & Subscription Management Dashboard."""

import asyncio
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from database import engine
from routes.health import router as health_router
from routes.auth import router as auth_router
from routes.contact import router as contact_router
from routes.newsletter import router as newsletter_router
from routes.servers import router as servers_router
from routes.clients import router as clients_router
from routes.subscriptions import router as subscriptions_router
from routes.payments import router as payments_router
from routes.tickets import router as tickets_router
from routes.followups import router as followups_router
from routes.dashboard import router as dashboard_router
from routes.plex import router as plex_router
from routes.discord import router as discord_router
from routes.messages import router as messages_router
from routes.ai import router as ai_router
from seed import seed_database


async def auto_start_discord_bot() -> None:
    """Auto-start the Discord bot if a token is configured."""
    try:
        from uuid import uuid4
        from sqlalchemy import select
        from database import async_session_factory
        from models import DiscordBotSettings
        from discord_bot.bot import start_bot_instance, get_bot

        # Check if already running
        bot = await get_bot()
        if bot and bot._is_ready:
            print("[Auto-Start] Bot is already running, skipping")
            return

        async with async_session_factory() as db:
            # Get or create bot settings
            result = await db.execute(select(DiscordBotSettings).limit(1))
            bot_settings = result.scalar_one_or_none()

            if not bot_settings:
                # Create bot settings from environment
                if settings.discord_bot_token:
                    print("[Auto-Start] Creating bot settings from environment...")
                    bot_settings = DiscordBotSettings(
                        id=uuid4(),
                        bot_token=settings.discord_bot_token,
                        is_enabled=True,
                        connection_status="disconnected",
                    )
                    db.add(bot_settings)
                    await db.commit()
                    await db.refresh(bot_settings)
                else:
                    print("[Auto-Start] No bot token configured, skipping bot start")
                    return
            else:
                # Update token from env if DB token is empty
                if not bot_settings.bot_token and settings.discord_bot_token:
                    bot_settings.bot_token = settings.discord_bot_token
                    await db.commit()

                # Ensure is_enabled is True
                if not bot_settings.is_enabled:
                    bot_settings.is_enabled = True
                    await db.commit()

            token = bot_settings.bot_token
            if not token:
                print("[Auto-Start] No bot token available, skipping bot start")
                return

        # Start the bot in background
        print(f"[Auto-Start] Starting Discord bot...")
        db_url = settings.database_url
        guild_id = settings.discord_guild_id or None

        async def start_bot_task():
            try:
                await start_bot_instance(
                    db_url=db_url,
                    token=token,
                    guild_id=guild_id,
                )
                print("[Auto-Start] Discord bot started successfully!")
            except Exception as e:
                import traceback
                print(f"[Auto-Start] Bot start error: {e}")
                traceback.print_exc()

        asyncio.create_task(start_bot_task())

    except Exception as e:
        print(f"[Auto-Start] Error during bot auto-start: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """
    Application lifespan manager.

    Handles startup and shutdown events.
    """
    # Startup
    print("Starting application...")

    # Seed database with admin user
    try:
        await seed_database()
    except Exception as e:
        print(f"Warning: Could not seed database: {e}")

    # Auto-start Discord bot
    try:
        await auto_start_discord_bot()
    except Exception as e:
        print(f"Warning: Could not auto-start Discord bot: {e}")

    yield

    # Shutdown
    print("Shutting down application...")

    # Stop Discord bot gracefully
    try:
        from discord_bot.bot import stop_bot_instance
        await stop_bot_instance()
        print("Discord bot stopped.")
    except Exception as e:
        print(f"Warning: Error stopping Discord bot: {e}")

    await engine.dispose()


# Create FastAPI application
app = FastAPI(
    title="Discord Subscription Manager API",
    description="""
    Backend API for Discord Ticket & Subscription Management Dashboard.

    ## Features
    - IPTV & Plex subscription management
    - Discord ticket import and tracking
    - Client relationship management
    - Payment tracking
    - Sales analytics
    - Follow-up reminders
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)


# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include API routers
app.include_router(
    health_router,
    tags=["health"],
)
app.include_router(
    auth_router,
    prefix="/auth",
    tags=["authentication"],
)
app.include_router(
    contact_router,
    prefix="/contact",
    tags=["contact"],
)
app.include_router(
    newsletter_router,
    prefix="/newsletter",
    tags=["newsletter"],
)

# Subscription management routers
app.include_router(
    servers_router,
    prefix="/servers",
    tags=["servers"],
)
app.include_router(
    clients_router,
    prefix="/clients",
    tags=["clients"],
)
app.include_router(
    subscriptions_router,
    prefix="/subscriptions",
    tags=["subscriptions"],
)
app.include_router(
    payments_router,
    prefix="/payments",
    tags=["payments"],
)
app.include_router(
    tickets_router,
    prefix="/tickets",
    tags=["tickets"],
)
app.include_router(
    followups_router,
    prefix="/followups",
    tags=["followups"],
)
app.include_router(
    dashboard_router,
    prefix="/dashboard",
    tags=["dashboard"],
)
app.include_router(
    plex_router,
    prefix="/plex",
    tags=["plex-management"],
)

# Discord integration routers
app.include_router(
    discord_router,
    tags=["discord"],
)
app.include_router(
    messages_router,
    tags=["messages"],
)
app.include_router(
    ai_router,
    tags=["ai"],
)


@app.get("/", tags=["root"])
async def root():
    """API root endpoint."""
    return {
        "name": "Discord Subscription Manager API",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
        "features": [
            "IPTV & Plex subscription management",
            "Discord ticket tracking",
            "Discord bot integration",
            "Ticket message history",
            "AI-powered ticket summarization",
            "Full-text search",
            "Client management",
            "Payment tracking",
            "Sales analytics",
        ],
    }
