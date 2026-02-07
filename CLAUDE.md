# 1af09831-8926-4c94-9cac-5de551ce573d

> AI Agent Guidance File - This file provides context for AI assistants working on this codebase.

## Overview

Full-stack landing page application generated with Boilerplate MCP Server.

## Tech Stack

- **Frontend**: Next.js 15 with App Router
- **Backend**: FastAPI with async SQLAlchemy
- **Database**: PostgreSQL 16
- **Container**: Docker + Docker Compose
- **Proxy**: Nginx (routes `/` to frontend, `/api` to backend)
- **Authentication**: JWT
- **Styling**: Tailwind CSS + Framer Motion

## Quick Commands

```bash
# Start all services (with build)
docker compose up --build

# Start in detached mode
docker compose up -d --build

# View logs
docker compose logs -f

# View specific service logs
docker compose logs -f frontend
docker compose logs -f backend

# Stop all services
docker compose down

# Clean up (remove volumes)
docker compose down -v
```

## Database Migrations

```bash
# Run pending migrations
docker compose exec backend alembic upgrade head

# Create new migration
docker compose exec backend alembic revision --autogenerate -m "description"

# Show migration history
docker compose exec backend alembic history

# Rollback last migration
docker compose exec backend alembic downgrade -1
```

## Project Structure

```
1af09831-8926-4c94-9cac-5de551ce573d/
├── frontend/              # Next.js application
│   ├── Dockerfile
│   ├── app/               # App Router pages
│   ├── components/        # React components
│   │   ├── ui/            # Base UI components
│   │   ├── layout/        # Layout components
│   │   └── sections/      # Page sections
│   └── lib/               # Utilities
├── backend/               # FastAPI application
│   ├── Dockerfile
│   ├── main.py            # FastAPI app
│   ├── config.py          # Configuration
│   ├── database.py        # Database setup
│   ├── models/            # SQLAlchemy models
│   ├── routes/            # API routes
│   └── migrations/        # Alembic migrations
├── database/              # Database init scripts
├── nginx/                 # Reverse proxy config
├── docker-compose.yml     # Container orchestration
└── .env                   # Environment variables
```

## API Endpoints

All API endpoints are accessible at `http://localhost:51813/api/`

### Health
- `GET /health` - Health check

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login (OAuth2 form)
- `GET /auth/me` - Get current user (requires auth)

### Contact
- `POST /contact` - Submit contact form
- `GET /contact` - List submissions (admin only)
- `PATCH /contact/{id}/read` - Mark as read (admin only)

### Newsletter
- `POST /newsletter/subscribe` - Subscribe to newsletter
- `POST /newsletter/unsubscribe` - Unsubscribe
- `GET /newsletter/subscribers` - List subscribers (admin only)

## Environment Variables

```bash
# Database
DB_NAME=app_db
DB_USER=app_user
DB_PASSWORD=<secure_password>

# Authentication
JWT_SECRET=<min_32_char_secret>

# Application
SITE_NAME=1af09831-8926-4c94-9cac-5de551ce573d
GATEWAY_PORT=51813
CORS_ORIGINS=http://localhost:51813
```

## Default Credentials

- Admin: `admin@example.com` / `admin123`

## Coding Standards

### Frontend
- Use TypeScript with strict mode
- Components in PascalCase
- Utilities in camelCase
- Use Tailwind for styling
- Prefer Server Components, use 'use client' only when needed

### Backend
- Use type hints everywhere
- Async functions for database operations
- Pydantic for validation
- Follow FastAPI best practices

## Development Tips

1. **Hot Reload**: Both frontend and backend support hot reload
2. **Database Changes**: Always create migrations for schema changes
3. **API Testing**: Use `/docs` for interactive API documentation
4. **Styling**: Use the existing Tailwind classes and component patterns

---

*Generated with [Boilerplate MCP Server](https://github.com/your-repo/boilerplate-mcp)*
