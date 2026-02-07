"""Configuration management using Pydantic settings."""

import os
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings with environment variable support."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Environment
    env: str = "development"
    debug: bool = True

    # Database
    database_url: str = "postgresql+asyncpg://app_user:password@localhost:5432/app_db"
    db_pool_size: int = 5
    db_max_overflow: int = 10

    # Authentication
    jwt_secret: str = "your-secret-key-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # Application
    site_name: str = "1af09831-8926-4c94-9cac-5de551ce573d"
    cors_origins: str = "http://localhost:3000"
    frontend_url: str = "http://localhost:3000"

    # Admin defaults
    admin_email: str = "admin@example.com"
    admin_password: str = "admin123"

    # Discord Bot
    discord_bot_token: str = ""
    discord_guild_id: str = ""

    # Gemini AI (for ticket summarization)
    gemini_api_key: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS origins from comma-separated string."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        """Check if running in production."""
        return self.env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


# Global settings instance
settings = get_settings()
