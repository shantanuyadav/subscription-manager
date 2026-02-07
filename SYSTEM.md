# SubManager - System Design Document

> **Version:** 2.0
> **Last Updated:** 2026-02-07
> **Classification:** Internal Engineering Reference
> **Application:** IPTV & Plex Subscription Dashboard with Discord Integration

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [System Architecture Overview](#2-system-architecture-overview)
3. [Infrastructure & Deployment](#3-infrastructure--deployment)
4. [Backend Architecture](#4-backend-architecture)
5. [Frontend Architecture](#5-frontend-architecture)
6. [Database Design](#6-database-design)
7. [Authentication & Authorization](#7-authentication--authorization)
8. [Discord Integration](#8-discord-integration)
9. [Plex Media Server Integration](#9-plex-media-server-integration)
10. [AI Integration (Google Gemini)](#10-ai-integration-google-gemini)
11. [API Reference](#11-api-reference)
12. [Data Flow Diagrams](#12-data-flow-diagrams)
13. [State Management](#13-state-management)
14. [Security Architecture](#14-security-architecture)
15. [Performance & Optimization](#15-performance--optimization)
16. [Error Handling Strategy](#16-error-handling-strategy)
17. [Testing Strategy](#17-testing-strategy)
18. [Deployment Pipeline](#18-deployment-pipeline)
19. [Monitoring & Observability](#19-monitoring--observability)
20. [Appendix](#20-appendix)

---

## 1. Executive Summary

### 1.1 Purpose

SubManager is a full-stack administration dashboard designed for managing IPTV and Plex media subscriptions, Discord-based support tickets, client relationships, and payment tracking. It serves as a unified control panel for subscription-based media service businesses.

### 1.2 Core Capabilities

| Capability | Description |
|---|---|
| **Subscription Management** | Track IPTV and Plex subscriptions with start/end dates, auto-renewal, and pricing |
| **Client Management** | Maintain client profiles linked to Discord accounts, subscriptions, and payment history |
| **Discord Ticket System** | Auto-detect, import, and manage support tickets from Discord channels |
| **Plex Server Monitoring** | Real-time session tracking, user management, library syncing, and health monitoring |
| **Payment Tracking** | Record payments across 8+ methods with status tracking and client linking |
| **AI-Powered Analysis** | Google Gemini integration for ticket summarization, sentiment analysis, and response suggestions |
| **Follow-Up Scheduling** | Schedule and track client follow-ups with due dates and status tracking |
| **Analytics Dashboard** | Revenue trends, subscription metrics, sales pipeline, and activity feeds |

### 1.3 Key Metrics

- **23+ API route groups** spanning 100+ endpoints
- **30+ database models** with full relational integrity
- **50+ frontend components** with animation support
- **5 external integrations**: Discord, Plex, PostgreSQL, Google Gemini, Nginx
- **Real-time Discord bot** with multi-guild support

---

## 2. System Architecture Overview

### 2.1 High-Level Architecture Diagram

```
                                    +------------------+
                                    |    Internet      |
                                    +--------+---------+
                                             |
                                    Port 51813 (HTTPS)
                                             |
                               +-------------+--------------+
                               |        Nginx Gateway       |
                               |    (Reverse Proxy, L7)     |
                               +-----+---------------+-----+
                                     |               |
                            /        |               |  /api
                    +-------+--------+     +---------+--------+
                    |   Next.js 15   |     |    FastAPI        |
                    |   (Frontend)   |     |    (Backend)      |
                    |   Port 3000    |     |    Port 8000      |
                    +-------+--------+     +-+------+------+--+
                            |                |      |      |
                            |         +------+  +---+  +---+------+
                            |         |         |      |          |
                    +-------+---+ +---+----+ +--+--+ +-+--------+ +--------+
                    | Browser   | | PG 16  | |Disc.| |Plex API  | |Gemini  |
                    | (Client)  | |  DB    | |Bot  | |Servers   | |AI API  |
                    +-----------+ +--------+ +-----+ +----------+ +--------+
```

### 2.2 Service Topology

```
docker-compose.yml
├── nginx          (nginx:alpine)      - Reverse proxy, port 51813:80
├── frontend       (node:20-alpine)    - Next.js 15, internal port 3000
├── backend        (python:3.12-slim)  - FastAPI + Discord Bot, internal port 8000
├── db             (postgres:16-alpine)- PostgreSQL 16, internal port 5432
└── migrate        (python:3.12-slim)  - Alembic migrations (runs once at startup)
```

### 2.3 Technology Stack Matrix

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Proxy** | Nginx | Alpine | L7 routing, WebSocket upgrade, path rewriting |
| **Frontend** | Next.js | 15 | App Router, SSR, React 19 |
| **UI Library** | React | 19 | Component-based UI |
| **Styling** | Tailwind CSS | 3.4.17 | Utility-first CSS |
| **Animation** | Framer Motion | 11.0.0 | Spring-based animations |
| **Charts** | Recharts | Latest | Revenue & service charts |
| **Icons** | Lucide React | Latest | 563+ icons |
| **Backend** | FastAPI | 0.109+ | Async REST API |
| **ORM** | SQLAlchemy | 2.0+ | Async ORM with PostgreSQL |
| **Database** | PostgreSQL | 16 | Primary data store |
| **Migrations** | Alembic | 1.13+ | Schema management |
| **Auth** | python-jose | 3.3+ | JWT tokens |
| **Password** | bcrypt | 4.0.1 | Password hashing |
| **Discord** | discord.py | 2.3+ | Bot framework |
| **Plex** | PlexAPI | 4.15+ | Plex server integration |
| **AI** | google-generativeai | 0.3+ | Gemini API |
| **Container** | Docker Compose | v2 | Service orchestration |

---

## 3. Infrastructure & Deployment

### 3.1 Docker Architecture

#### 3.1.1 Multi-Stage Build Strategy

**Backend Dockerfile:**
```
Stage 1: development
  - Base: python:3.12-slim
  - Hot reload: uvicorn --reload
  - Volume mounts for live editing
  - Health check: GET /health (30s interval)

Stage 2: production
  - Non-root user: appuser (UID 1001)
  - No reload flag
  - Same health check
```

**Frontend Dockerfile:**
```
Stage 1: development
  - Base: node:20-alpine
  - Turbopack: npm run dev --turbo
  - WATCHPACK_POLLING for container fs events
  - Health check: wget localhost:3000

Stage 2: builder
  - npm run build (Next.js optimization)

Stage 3: production
  - Standalone output (.next/standalone)
  - Non-root user: appuser (UID 1001)
  - node server.js
```

#### 3.1.2 Network Architecture

```
Docker Network (bridge: default)
┌────────────────────────────────────────────────────┐
│                                                    │
│  ┌─────────┐    ┌──────────┐    ┌───────────┐     │
│  │  nginx   │───>│ frontend │    │  backend  │     │
│  │ :80      │    │ :3000    │    │ :8000     │     │
│  └────┬─────┘    └──────────┘    └─────┬─────┘     │
│       │                                │           │
│       │          ┌──────────┐          │           │
│       └─────────>│   db     │<─────────┘           │
│                  │ :5432    │                       │
│                  └──────────┘                       │
│                                                    │
│  External: 51813:80 (nginx only)                   │
└────────────────────────────────────────────────────┘
```

#### 3.1.3 Volume Strategy

| Volume | Type | Purpose |
|---|---|---|
| `db_data` | Named | PostgreSQL data persistence across restarts |
| `./frontend:/app` | Bind | Hot reload for frontend development |
| `./backend:/app` | Bind | Hot reload for backend development |
| `/app/node_modules` | Anonymous | Prevent host node_modules override |
| `./nginx/nginx.conf` | Bind (RO) | Nginx configuration |
| `./database` | Bind | DB init scripts |

### 3.2 Nginx Configuration

```nginx
# Upstream definitions
upstream frontend { server frontend:3000; }
upstream backend  { server backend:8000;  }

server {
    listen 80;

    # Frontend (all non-API routes)
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Backend API (strips /api prefix)
    location /api {
        rewrite ^/api(.*)$ $1 break;
        proxy_pass http://backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Next.js HMR WebSocket
    location /_next/webpack-hmr {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

**Key Routing Rules:**
- `/` → Frontend (Next.js App Router)
- `/api/*` → Backend (path prefix stripped: `/api/health` → `/health`)
- `/_next/webpack-hmr` → Frontend WebSocket (hot reload)

### 3.3 Environment Configuration

```bash
# Database
DB_NAME=app_db
DB_USER=app_user
DB_PASSWORD=<secure_password>
DATABASE_URL=postgresql+asyncpg://${DB_USER}:${DB_PASSWORD}@db:5432/${DB_NAME}

# Authentication
JWT_SECRET=<min_32_char_secret>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Application
NODE_ENV=development
GATEWAY_PORT=51813
CORS_ORIGINS=http://localhost:51813,http://localhost:3000
FRONTEND_URL=http://localhost:51813
NEXT_PUBLIC_API_URL=/api

# Discord
DISCORD_BOT_TOKEN=<discord_bot_token>
DISCORD_GUILD_ID=<guild_snowflake_id>

# AI (Optional)
GEMINI_API_KEY=<gemini_api_key>

# Default Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=admin123
```

### 3.4 Startup Sequence

```
1. docker compose up --build
   │
   ├── db (PostgreSQL 16)
   │   ├── Init: uuid-ossp extension
   │   └── Health check: pg_isready (5s interval, 5 retries)
   │
   ├── migrate (waits for db healthy)
   │   ├── alembic upgrade head
   │   └── Exits on completion
   │
   ├── backend (waits for db + migrate)
   │   ├── FastAPI startup
   │   ├── Seed admin user
   │   ├── Auto-start Discord bot (background task)
   │   └── Health check: GET /health
   │
   ├── frontend
   │   ├── Next.js dev server (Turbopack)
   │   └── Health check: wget localhost:3000
   │
   └── nginx (waits for frontend + backend)
       └── Reverse proxy on port 51813
```

---

## 4. Backend Architecture

### 4.1 Application Structure

```
backend/
├── main.py                    # FastAPI app, lifespan, route registration
├── config.py                  # Pydantic BaseSettings configuration
├── database.py                # SQLAlchemy async engine, session factory, mixins
├── dependencies.py            # FastAPI dependencies (auth, services)
├── models/                    # SQLAlchemy ORM models
│   ├── __init__.py            # Model exports
│   ├── user.py                # User model
│   ├── contact.py             # Contact & Newsletter models
│   ├── subscription.py        # Core business models (17+ models)
│   ├── plex.py                # Plex integration models (5 models)
│   └── discord.py             # Discord integration models (6 models)
├── schemas/                   # Pydantic request/response schemas
│   ├── base.py                # Base schemas, pagination
│   ├── auth.py                # Auth schemas
│   ├── user.py                # User CRUD schemas
│   ├── contact.py             # Contact schemas
│   ├── subscription.py        # Subscription schemas (30+ schemas)
│   └── plex.py                # Plex schemas (15+ schemas)
├── routes/                    # FastAPI route handlers
│   ├── health.py              # Health check
│   ├── auth.py                # Authentication
│   ├── contact.py             # Contact form
│   ├── newsletter.py          # Newsletter management
│   ├── servers.py             # IPTV & Plex servers
│   ├── clients.py             # Client management
│   ├── subscriptions.py       # Subscription CRUD
│   ├── payments.py            # Payment tracking
│   ├── tickets.py             # Discord tickets
│   ├── followups.py           # Follow-up scheduling
│   ├── dashboard.py           # Analytics & stats
│   ├── plex.py                # Plex API operations
│   ├── discord_routes.py      # Discord guild management
│   ├── messages.py            # Ticket messages
│   └── ai.py                  # AI summarization
├── services/                  # Business logic layer
│   ├── auth.py                # JWT & password management
│   ├── user.py                # User operations
│   ├── contact.py             # Contact & newsletter operations
│   ├── discord_service.py     # Discord data operations
│   ├── plex_service.py        # Plex API integration
│   └── ai_service.py          # Google Gemini integration
├── discord_bot/               # Discord bot module
│   ├── __init__.py            # Bot singleton management
│   ├── bot.py                 # SubManagerBot class
│   └── ticket_detector.py     # Ticket channel detection AI
├── migrations/                # Alembic migrations
│   ├── env.py                 # Migration environment
│   └── versions/              # Migration files (9 total)
├── requirements.txt           # Python dependencies
├── Dockerfile                 # Multi-stage build
└── alembic.ini                # Alembic configuration
```

### 4.2 Layered Architecture Pattern

```
┌──────────────────────────────────────────────────┐
│                  Route Layer                      │
│         (FastAPI APIRouter handlers)              │
│    Request validation, response formatting        │
├──────────────────────────────────────────────────┤
│              Dependency Layer                     │
│     (get_current_user, get_db, etc.)             │
│   Authentication, authorization, DI              │
├──────────────────────────────────────────────────┤
│               Service Layer                       │
│    (AuthService, UserService, PlexService, etc.) │
│  Business logic, external API calls, validation  │
├──────────────────────────────────────────────────┤
│                Model Layer                        │
│        (SQLAlchemy ORM models)                   │
│   Database mapping, relationships, constraints   │
├──────────────────────────────────────────────────┤
│              Database Layer                       │
│     (AsyncSession, asyncpg, PostgreSQL 16)       │
│   Connection pooling, transactions, migrations   │
└──────────────────────────────────────────────────┘
```

### 4.3 Dependency Injection

```python
# Authentication chain
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

get_current_user_optional(token?) → User | None
    └── get_current_user(token) → User          # 401 if missing
        └── get_current_active_user() → User    # 401 if inactive
            └── get_current_admin_user() → User # 403 if not admin

# Database session
get_db() → AsyncSession  # Auto-commit on success, rollback on error

# Service injection pattern
class ServiceDep:
    async def __call__(db: AsyncSession = Depends(get_db)):
        return ServiceClass(db)
```

### 4.4 Configuration Management

```python
class Settings(BaseSettings):
    # Core
    env: str = "development"
    debug: bool = True

    # Database
    database_url: str                      # postgresql+asyncpg://...
    db_pool_size: int = 5
    db_max_overflow: int = 10

    # JWT
    jwt_secret: str                        # Min 32 chars
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # External Services
    discord_bot_token: str = ""
    discord_guild_id: str = ""
    gemini_api_key: str = ""

    # Properties
    cors_origins_list → List[str]          # Parsed from comma-separated
    is_production → bool                   # env == "production"

    model_config = SettingsConfigDict(env_file=".env")
```

### 4.5 Database Mixins

```python
class UUIDMixin:
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid4
    )

class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        server_default=func.now(), onupdate=func.now()
    )
```

---

## 5. Frontend Architecture

### 5.1 Application Structure

```
frontend/
├── app/                           # Next.js App Router
│   ├── layout.tsx                 # Root layout (AuthProvider, Toaster)
│   ├── page.tsx                   # Public landing page
│   ├── login/page.tsx             # Login form
│   ├── register/page.tsx          # Registration form
│   ├── profile/page.tsx           # User profile
│   ├── dashboard/page.tsx         # Redirect to /admin
│   └── admin/                     # Protected admin routes
│       ├── layout.tsx             # Admin layout (sidebar, auth check)
│       ├── page.tsx               # Dashboard (stats, charts, alerts)
│       ├── clients/page.tsx       # Client management
│       ├── subscriptions/page.tsx # Subscription management
│       ├── servers/page.tsx       # IPTV & Plex servers
│       ├── payments/page.tsx      # Payment records
│       ├── tickets/               # Ticket management
│       │   ├── page.tsx           # Ticket list
│       │   └── [ticketId]/page.tsx # Ticket detail + chat
│       ├── followups/page.tsx     # Follow-up scheduler
│       ├── plex/                  # Plex management
│       │   ├── page.tsx           # Plex overview
│       │   └── [serverId]/page.tsx # Server detail
│       ├── discord/               # Discord management
│       │   ├── channels/page.tsx  # Channel list
│       │   ├── members/page.tsx   # Member management
│       │   └── roles/page.tsx     # Role configuration
│       └── settings/
│           └── discord/page.tsx   # Discord bot settings
├── components/                    # React components
│   ├── ui/                        # Base UI library
│   │   ├── Button.tsx             # 6 variants, loading state
│   │   ├── Card.tsx               # Glass, gradient, glow effects
│   │   ├── Badge.tsx              # Status badges with pulse
│   │   ├── Input.tsx              # Form inputs with icons
│   │   ├── Textarea.tsx           # Multi-line text input
│   │   ├── Select.tsx             # Custom dropdown
│   │   ├── Modal.tsx              # Dialog + ConfirmDialog
│   │   ├── Skeleton.tsx           # Loading placeholders
│   │   └── AnimatedCounter.tsx    # Animated number display
│   ├── modals/                    # Business modals
│   │   ├── ClientModal.tsx        # Client create/edit
│   │   ├── SubscriptionModal.tsx  # Subscription create
│   │   ├── PaymentModal.tsx       # Payment recording
│   │   ├── FollowUpModal.tsx      # Follow-up scheduling
│   │   ├── ServerModal.tsx        # Server management
│   │   ├── ImportTicketsModal.tsx  # Bulk ticket import
│   │   └── CloseTicketDialog.tsx  # Close with delete/move options
│   ├── charts/                    # Data visualization
│   │   ├── RevenueChart.tsx       # Line/area revenue trend
│   │   └── ServicePieChart.tsx    # Revenue by service donut
│   ├── chat/                      # Ticket messaging
│   │   ├── ChatMessage.tsx        # Message bubble
│   │   ├── ChatThread.tsx         # Conversation thread
│   │   ├── ChatSearch.tsx         # Message search
│   │   └── AISummaryCard.tsx      # AI summary display
│   ├── plex/                      # Plex-specific components
│   │   ├── PlexConnectionTest.tsx # Connection tester
│   │   ├── PlexServerHealth.tsx   # Health status
│   │   ├── PlexSessionCard.tsx    # Active stream card
│   │   ├── PlexUserList.tsx       # User management list
│   │   ├── PlexUserInviteModal.tsx # Invitation form
│   │   └── PlexActivityMonitor.tsx # Real-time monitoring
│   ├── layout/                    # Layout components
│   │   └── ClientToaster.tsx      # Toast notification mount
│   └── sections/                  # Landing page sections
│       └── (hero, features, etc.)
├── lib/                           # Utilities
│   ├── api.ts                     # API client (1676 lines, 100+ functions)
│   ├── animations.ts              # Framer Motion variants
│   └── utils.ts                   # cn() utility function
├── contexts/
│   └── AuthContext.tsx            # Authentication context
├── next.config.ts                 # Next.js configuration
├── tailwind.config.ts             # Tailwind customization
├── tsconfig.json                  # TypeScript strict mode
├── package.json                   # Dependencies
└── Dockerfile                     # Multi-stage build
```

### 5.2 Component Library Design

#### 5.2.1 Button System

```typescript
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

interface ButtonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean        // Shows spinner, disables interaction
  icon?: React.ReactNode     // Optional icon
  iconPosition?: 'left' | 'right'
  children: React.ReactNode
}

// Primary: bg-gradient-to-r from-primary-600 to-primary-500
// Danger:  bg-gradient-to-r from-red-600 to-red-500
// Success: bg-gradient-to-r from-green-600 to-green-500
// Ghost:   bg-transparent, hover:bg-gray-800
```

#### 5.2.2 Card System

```typescript
interface CardProps {
  glass?: boolean         // backdrop-blur-md bg-white/5
  gradient?: GradientType // primary | success | warning | danger | purple | cyan
  hover?: boolean         // scale + border glow on hover
  glow?: boolean          // permanent glow effect
  padding?: 'none' | 'sm' | 'md' | 'lg'
  animated?: boolean      // Framer Motion entrance
}
```

#### 5.2.3 Modal System

```typescript
interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'
  closeOnEscape?: boolean
  closeOnBackdropClick?: boolean
  showCloseButton?: boolean
  children: React.ReactNode
}

// CloseTicketDialog: 2-step modal
// Step 1: Choose action (Move to Channels | Delete Permanently)
// Step 2a: Confirm move (simple confirm)
// Step 2b: Type "DELETE" verification for permanent deletion
```

### 5.3 Animation System

```typescript
// Core animation variants (lib/animations.ts)
const fadeInUp = {
  hidden:  { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
}

const scaleIn = {
  hidden:  { opacity: 0, scale: 0.9 },
  visible: { opacity: 1, scale: 1 }
}

const staggerContainer = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.1 } }
}

const slideInFromLeft = {
  hidden:  { opacity: 0, x: -30 },
  visible: { opacity: 1, x: 0 }
}

// Tailwind custom animations
@keyframes shimmer     { 0% translateX(-100%) → 100% translateX(100%) }
@keyframes pulse-slow  { 0% opacity:1 → 50% opacity:0.6 → 100% opacity:1 }
@keyframes float       { 0% translateY(0) → 50% translateY(-10px) → 100% translateY(0) }
@keyframes glow        { 0% boxShadow:0 → 50% boxShadow:glow → 100% boxShadow:0 }
```

### 5.4 Routing Architecture

```
Route Map
├── /                           [Public]  Landing page
├── /login                      [Public]  Authentication
├── /register                   [Public]  Registration
├── /profile                    [Auth]    User profile
├── /dashboard                  [Auth]    → Redirects to /admin
└── /admin                      [Admin]   Protected admin area
    ├── /                       Dashboard (stats, charts, alerts, quick actions)
    ├── /clients                Client CRUD, search, filtering
    ├── /subscriptions          Subscription management, renewal, cancellation
    ├── /servers                IPTV & Plex server configuration
    ├── /payments               Payment recording, filtering by date/method
    ├── /tickets                Ticket list, close dialog, clear all
    │   └── /[ticketId]         Ticket detail, chat, notes, AI summary
    ├── /followups              Follow-up scheduling and tracking
    ├── /plex                   Plex activity overview (all servers)
    │   └── /[serverId]         Individual server: sessions, users, libraries, health
    └── /discord
        ├── /channels           Channel management, monitoring flags
        ├── /members            Member list, VIP/staff flags, client linking
        ├── /roles              Role configuration, VIP/staff assignment
        └── /settings/discord   Bot settings, sync configuration
```

---

## 6. Database Design

### 6.1 Entity-Relationship Diagram

```
                    ┌──────────┐
                    │   User   │
                    │  (Auth)  │
                    └────┬─────┘
                         │ 1:1 optional
                    ┌────┴─────┐
                    │  Client  │──────────────────────────┐
                    └──┬───┬───┘                          │
                       │   │                              │
           ┌───────────┘   └───────────┐                  │
           │                           │                  │
    ┌──────┴──────┐           ┌────────┴────────┐   ┌─────┴──────────┐
    │Subscription │           │    Payment      │   │ ClientFollowUp │
    └──┬──────┬───┘           └─────────────────┘   └────────────────┘
       │      │
  ┌────┘      └────┐
  │                │
┌─┴──────────┐  ┌──┴──────────┐
│ IPTVServer │  │ PlexServer  │──────────┐
└────────────┘  └──┬──────────┘          │
                   │               ┌─────┴──────────┐
            ┌──────┼───────┐       │                │
            │      │       │  ┌────┴──────┐  ┌──────┴──────┐
     ┌──────┴──┐ ┌─┴─────┐│  │PlexUser   │  │PlexInvitation│
     │PlexSess.│ │PlexLib.││  └───────────┘  └─────────────┘
     └─────────┘ └────────┘│
                    ┌───────┴────────┐
                    │PlexServerHealth│
                    └────────────────┘

    ┌──────────────┐
    │DiscordGuild  │────────────────────────────────┐
    └──┬───┬───┬───┘                                │
       │   │   │                                    │
  ┌────┘   │   └────┐                               │
  │        │        │                               │
┌─┴──────┐│  ┌─────┴──────┐                        │
│Disc.Role││  │Disc.Channel│                        │
└─────────┘│  └────────────┘                        │
           │                                        │
    ┌──────┴──────┐                          ┌──────┴──────┐
    │DiscordMember│──(client_id)──> Client   │TicketMessage│
    └─────────────┘                          └──────┬──────┘
                                                    │
                                             ┌──────┴──────┐
                                             │DiscordTicket│
                                             └──┬──────┬───┘
                                                │      │
                                         ┌──────┘      └──────┐
                                         │                     │
                                  ┌──────┴──────┐       ┌──────┴───┐
                                  │ TicketNote  │       │TicketMsg │
                                  └─────────────┘       └──────────┘
```

### 6.2 Core Models Detail

#### 6.2.1 User Model

```sql
TABLE users (
    id          UUID PRIMARY KEY DEFAULT uuid4(),
    email       VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,  -- bcrypt
    name        VARCHAR(255),
    is_active   BOOLEAN DEFAULT TRUE,
    is_admin    BOOLEAN DEFAULT FALSE,
    last_login  TIMESTAMP,
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);
INDEX ix_users_email_active ON users(email, is_active);
```

#### 6.2.2 Client Model

```sql
TABLE clients (
    id                  UUID PRIMARY KEY,
    -- Discord identity
    discord_id          VARCHAR(50) UNIQUE,
    discord_username    VARCHAR(255),
    discord_discriminator VARCHAR(10),
    discord_avatar      VARCHAR(500),
    -- Contact info
    email               VARCHAR(255),
    phone               VARCHAR(50),
    name                VARCHAR(255) NOT NULL,
    -- Status
    status              VARCHAR(50) DEFAULT 'active',
    tags                JSONB,          -- Flexible tagging
    notes               TEXT,
    -- Computed metrics
    total_spent         DECIMAL(10,2) DEFAULT 0,
    subscription_count  INTEGER DEFAULT 0,
    -- Links
    user_id             UUID REFERENCES users(id),
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);
```

#### 6.2.3 Subscription Model

```sql
TABLE subscriptions (
    id              UUID PRIMARY KEY,
    client_id       UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    service_type    service_type_enum NOT NULL, -- 'iptv' | 'plex'
    iptv_server_id  UUID REFERENCES iptv_servers(id),
    plex_server_id  UUID REFERENCES plex_servers(id),
    start_date      DATE NOT NULL,
    end_date        DATE NOT NULL,
    duration_months INTEGER DEFAULT 1,
    auto_renew      BOOLEAN DEFAULT FALSE,
    username        VARCHAR(255),   -- Service credentials
    password        VARCHAR(255),
    plex_email      VARCHAR(255),
    price           DECIMAL(10,2) NOT NULL,
    status          subscription_status_enum DEFAULT 'active',
    notes           TEXT,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);
-- Properties: is_expiring_soon (≤7 days), days_remaining
```

#### 6.2.4 Discord Ticket Model

```sql
TABLE discord_tickets (
    id                  UUID PRIMARY KEY,
    discord_ticket_id   VARCHAR(50) UNIQUE NOT NULL,
    discord_channel_id  VARCHAR(50),
    discord_guild_id    VARCHAR(50),
    client_id           UUID REFERENCES clients(id),
    member_id           UUID REFERENCES discord_members(id),
    subject             VARCHAR(500) NOT NULL,
    description         TEXT,
    category            VARCHAR(100) DEFAULT 'general',
    status              ticket_status_enum DEFAULT 'open',
    priority            ticket_priority_enum DEFAULT 'medium',
    opened_at           TIMESTAMP,
    closed_at           TIMESTAMP,
    last_activity       TIMESTAMP,
    assigned_to         VARCHAR(100),
    is_sales_opportunity BOOLEAN DEFAULT FALSE,
    converted_to_sale   BOOLEAN DEFAULT FALSE,
    needs_reply         BOOLEAN DEFAULT FALSE,
    ticket_metadata     JSONB,
    messages_count      INTEGER DEFAULT 0,
    ai_summary          TEXT,
    summary_generated_at TIMESTAMP,
    creator_discord_id  VARCHAR(50),
    creator_username    VARCHAR(255),
    creator_avatar      VARCHAR(500),
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);
```

### 6.3 Enum Definitions

```python
# Service & Subscription
class ServiceType(str, Enum):      IPTV = "iptv", PLEX = "plex"
class SubscriptionStatus(str, Enum): ACTIVE, EXPIRED, CANCELLED, PENDING, TRIAL

# Payment
class PaymentMethod(str, Enum):    CASH, PAYPAL, CREDIT_CARD, CRYPTO,
                                   BANK_TRANSFER, VENMO, CASHAPP, ZELLE, OTHER
class PaymentStatus(str, Enum):    PENDING, COMPLETED, FAILED, REFUNDED, PARTIAL

# Tickets
class TicketStatus(str, Enum):     OPEN, IN_PROGRESS, WAITING, RESOLVED, CLOSED
class TicketPriority(str, Enum):   LOW, MEDIUM, HIGH, URGENT

# Follow-ups
class FollowUpStatus(str, Enum):   PENDING, CONTACTED, RESPONDED, CONVERTED,
                                   NOT_INTERESTED, NO_RESPONSE

# Contact
class ContactStatus(str, Enum):    NEW, READ, REPLIED, ARCHIVED

# Plex
class PlexUserStatus(str, Enum):   ACTIVE, PENDING_INVITE, REMOVED, EXPIRED
class PlexInvitationStatus(str, Enum): PENDING, ACCEPTED, EXPIRED, CANCELLED, FAILED
```

### 6.4 Foreign Key Cascade Strategy

| Relationship | ON DELETE | Rationale |
|---|---|---|
| Subscription → Client | CASCADE | Deleting client removes their subscriptions |
| Payment → Client | CASCADE | Deleting client removes their payments |
| Payment → Subscription | SET NULL | Subscription deletion preserves payment records |
| TicketMessage → DiscordTicket | CASCADE | Deleting ticket removes all messages |
| TicketNote → DiscordTicket | CASCADE | Deleting ticket removes all notes |
| ClientFollowUp → Client | CASCADE | Deleting client removes follow-ups |
| ClientFollowUp → DiscordTicket | SET NULL | Ticket deletion preserves follow-up records |
| DiscordRole → DiscordGuild | CASCADE | Deleting guild removes roles |
| DiscordMember → DiscordGuild | CASCADE | Deleting guild removes members |
| DiscordChannel → DiscordGuild | CASCADE | Deleting guild removes channels |
| PlexUser → PlexServer | CASCADE | Deleting server removes user records |
| PlexSession → PlexServer | CASCADE | Deleting server removes session records |

### 6.5 Full-Text Search

```sql
-- Ticket message search using PostgreSQL tsvector
ALTER TABLE ticket_messages ADD COLUMN search_vector TSVECTOR;
CREATE INDEX ix_ticket_messages_search ON ticket_messages USING GIN(search_vector);

-- Auto-update trigger
CREATE FUNCTION ticket_messages_search_trigger() RETURNS trigger AS $$
BEGIN
    NEW.search_vector := to_tsvector('english', COALESCE(NEW.content, ''));
    RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER tsvector_update
    BEFORE INSERT OR UPDATE ON ticket_messages
    FOR EACH ROW EXECUTE FUNCTION ticket_messages_search_trigger();
```

### 6.6 Migration History

| # | Migration | Description |
|---|---|---|
| 1 | `20240101_000000` | Initial schema: users, contacts, newsletter |
| 2 | `20240102_000000` | Subscription management: servers, clients, subscriptions, payments |
| 3 | `20240103_000000` | Plex management: users, sessions, libraries, health, invitations |
| 4 | `20240104_000000` | Discord integration: guilds, bot settings, messages with FTS |
| 5 | `20240105_000000` | Discord sync: roles, members, channels |
| 6 | `4a0f5d1d0766` | Add `needs_reply` boolean to discord_tickets |
| 7 | `75dd11531f90` | Add `member_id` FK to discord_tickets |
| 8 | `7dd2d4329752` | Create `ticket_notes` table |
| 9 | `dc41fbaf07f2` | Make `client_id` nullable in follow_ups |

---

## 7. Authentication & Authorization

### 7.1 JWT Token Architecture

```
Authentication Flow
──────────────────

1. POST /auth/login { email, password }
   │
   ├── Verify credentials (bcrypt)
   ├── Generate access_token  (30 min TTL, type: "access")
   ├── Generate refresh_token (7 day TTL, type: "refresh")
   └── Return { access_token, refresh_token, token_type: "bearer", expires_in }

2. Authenticated Request
   Authorization: Bearer <access_token>
   │
   ├── Extract token from header
   ├── Decode JWT (HS256)
   ├── Validate expiration
   ├── Lookup user by sub claim
   └── Return User object to handler

3. Token Refresh
   POST /auth/refresh { refresh_token }
   │
   ├── Decode refresh token
   ├── Validate type == "refresh"
   ├── Generate new access_token + refresh_token
   └── Return new token pair

4. Client-Side Token Management
   ├── Tokens stored in localStorage
   ├── access_token sent in Authorization header
   ├── On 401: Attempt refresh with refresh_token
   ├── On refresh failure: Clear tokens, redirect to /login
   └── On logout: Clear localStorage
```

### 7.2 Token Payload Structure

```json
{
  "sub": "user-uuid-here",
  "exp": 1707350400,
  "iat": 1707348600,
  "type": "access"  // or "refresh"
}
```

### 7.3 Authorization Levels

```
                    ┌─────────────────────┐
                    │    Public Routes     │
                    │  /, /login, /health  │
                    └──────────┬──────────┘
                               │
                    ┌──────────┴──────────┐
                    │  Authenticated User  │
                    │   get_current_user   │
                    │  /profile, /auth/me  │
                    └──────────┬──────────┘
                               │
                    ┌──────────┴──────────┐
                    │    Active User       │
                    │ get_current_active   │
                    │  is_active == True   │
                    └──────────┬──────────┘
                               │
                    ┌──────────┴──────────┐
                    │    Admin User        │
                    │ get_current_admin    │
                    │  is_admin == True    │
                    │  /admin/* routes     │
                    └─────────────────────┘
```

### 7.4 Password Requirements

```python
# Registration validation (schema)
password: str  # Field(min_length=8, max_length=128)

# Client-side validation
- Minimum 8 characters
- At least one uppercase letter [A-Z]
- At least one lowercase letter [a-z]
- At least one digit [0-9]

# Server-side hashing
bcrypt with default rounds (12)
```

---

## 8. Discord Integration

### 8.1 Bot Architecture

```
SubManagerBot (commands.Bot)
├── Intents: message_content, guilds, members, messages
├── Command Prefix: "!sm "
├── Database: Dedicated async SQLAlchemy engine
│
├── Event Handlers
│   ├── on_ready()
│   │   ├── Update DiscordBotSettings.connection_status = "connected"
│   │   ├── Set _is_ready = True
│   │   └── Log connected guilds
│   │
│   └── on_message(message)
│       ├── Skip bot messages
│       ├── Skip DMs (guild only)
│       ├── Get/create TicketDetector for guild
│       ├── Check if ticket channel
│       │   ├── YES → Sync message to TicketMessage table
│       │   └── NO  → Check if needs attention
│       │       ├── Bot/staff message → Skip
│       │       ├── Casual message → Skip (message_needs_attention)
│       │       └── Substantive → Auto-create DiscordTicket
│       ├── Update ticket.last_activity
│       ├── Update ticket.needs_reply (if customer message)
│       └── Store TicketMessage with author metadata
│
├── Callbacks
│   ├── on_ticket_sync: Notify when ticket synced
│   └── on_ticket_close: Trigger AI summarization
│
└── Lifecycle
    ├── start_bot(token): Async task creation
    ├── stop_bot(): Graceful disconnect
    └── get_bot(): Singleton accessor
```

### 8.2 Ticket Detection Logic

```python
class TicketDetector:
    # Channel name patterns
    TICKET_PATTERNS = [
        r'ticket-\d+',
        r'ticket-[a-z0-9]+',
        r'[\w]+-ticket-\d+'
    ]

    # Category names that indicate tickets
    TICKET_CATEGORIES = [
        'tickets', 'support', 'support tickets',
        'open tickets', 'closed tickets', 'archive'
    ]

    # Known ticket bot IDs
    TICKET_BOTS = {
        557628352828014614: "Ticket Tool",
        508391840525975553: "TicketBot"
    }

    def is_ticket_channel(channel) → bool:
        # 1. Check guild settings (ticket_category_ids, ticket_channel_prefix)
        # 2. Check channel name against patterns
        # 3. Check parent category name
        # 4. Check for ticket bot presence

    def is_staff_member(member) → bool:
        # Check member roles against guild.staff_role_ids

    def get_ticket_category(channel) → str:
        # Classify: support, sales, billing, technical, general
```

### 8.3 Message Attention Filter

```python
def message_needs_attention(content: str) → bool:
    """Determine if a message warrants creating a ticket."""

    DISMISS_PATTERNS = [
        "thank", "thanks", "thx", "ty", "ok", "okay",
        "bye", "goodbye", "cya", "cool", "nice", "great",
        "lol", "lmao", "haha", "yes", "no", "sure",
        "np", "welcome", "cheers", "alright", "fine",
        "got it", "sounds good", "perfect", "awesome",
        "understood", "noted", "roger", "copy", "ack"
    ]

    if len(content) < 4: return False
    if content.strip().lower() in DISMISS_PATTERNS: return False
    return True
```

### 8.4 Discord Data Sync Architecture

```
Sync Operations
├── Full Guild Sync (triggerFullGuildSync)
│   ├── Sync members → DiscordMember table
│   ├── Sync roles → DiscordRole table
│   ├── Sync channels → DiscordChannel table
│   └── Update guild timestamps
│
├── Ticket Sync (on_message event)
│   ├── Detect ticket channel
│   ├── Create/update DiscordTicket
│   ├── Store TicketMessage
│   └── Update needs_reply flag
│
├── Auto-Link Operations
│   ├── Match DiscordMember.discord_id → Client.discord_id
│   ├── Match DiscordTicket.creator_discord_id → Client.discord_id
│   └── Create clients for VIP members
│
└── Member Management
    ├── Import VIP members as clients
    ├── Link existing members to clients
    └── Track join/leave events
```

---

## 9. Plex Media Server Integration

### 9.1 Service Architecture

```
PlexService
├── Connection Management
│   ├── test_connection(url, token) → PlexConnectionResult
│   ├── get_server_info(server_id) → PlexServerInfo
│   └── _get_plex_connection(server) → PlexServer (PlexAPI)
│
├── Session Monitoring (Real-time)
│   ├── get_active_sessions(server_id) → PlexSession[]
│   └── _sync_sessions_to_db() → void
│
│   Session Data Captured:
│   ├── User: plex_user_id, username
│   ├── Media: title, type, parent/grandparent titles
│   ├── Playback: duration, offset, state (playing/paused/buffering)
│   ├── Player: device, platform, product, IP address
│   ├── Transcode: decision (direct/transcode), HW encoding
│   └── Bandwidth: kbps
│
├── User Management
│   ├── get_server_users() → PlexUser[]
│   ├── import_users(create_clients) → ImportResult
│   ├── invite_user(email, libraries, client_id) → InviteResult
│   └── remove_user(plex_user_id) → RemoveResult
│
├── Library Management
│   ├── sync_libraries() → SyncResult
│   └── get_libraries() → PlexLibrary[]
│
└── Health Monitoring
    ├── health_check() → PlexHealthCheck
    │   ├── Connection test (response time)
    │   ├── Version check
    │   ├── Active session count
    │   └── Save to PlexServerHealth history
    └── get_health_history(limit) → PlexHealthCheck[]
```

### 9.2 Plex Data Models

```
PlexServer
├── server_url, plex_token        # Connection credentials
├── max_users / current_users     # Capacity tracking
├── monthly_price                 # Revenue tracking
├── libraries (JSON cache)        # Cached library list
├── machine_id, friendly_name     # Auto-detected metadata
├── is_online, last_health_check  # Health status
└── Relationships: subscriptions, users, sessions, libraries, health records

PlexUser
├── plex_user_id, username, email # Identity
├── thumb (avatar URL)            # Profile image
├── is_home_user, is_admin        # Access level
├── shared_libraries (JSON)       # Library access
├── last_seen, total_plays        # Activity tracking
├── status: ACTIVE | PENDING | REMOVED | EXPIRED
└── client_id → Client            # Business linking

PlexSession (Current streams)
├── session_key, username         # Session identity
├── media_title, media_type       # What's being watched
├── player_state: playing | paused | buffering
├── progress_percent              # Computed from duration/offset
├── transcode decision            # Direct play vs transcode
└── bandwidth_kbps                # Network usage
```

---

## 10. AI Integration (Google Gemini)

### 10.1 AI Service Architecture

```python
class AIService:
    """Google Gemini integration for ticket intelligence."""

    # Configuration
    model = "gemini-1.5-flash"  # Fast, cost-effective
    api_key: retrieved from DiscordBotSettings or global config

    # Capabilities
    summarize_ticket(messages)   → str  # Conversation summary
    extract_key_issues(messages) → List[str]  # Topic extraction
    detect_sentiment(messages)   → SentimentResult  # Satisfaction analysis
    suggest_response(messages)   → str  # Staff response suggestion

    # Message Formatting
    _format_messages_for_prompt(messages) → str
    # Format: "[timestamp] username (staff/customer): content"

    # Persistence
    summarize_ticket_and_save(ticket_id)
    # Generates summary → saves to ticket.ai_summary
    # Updates ticket.summary_generated_at
```

### 10.2 AI Prompt Templates

```
SUMMARIZE:
"Summarize this customer support conversation concisely.
Include: main issue, resolution status, key decisions made."

EXTRACT ISSUES:
"Extract the key issues or topics discussed.
Return as a JSON array of strings."

SENTIMENT:
"Analyze the customer sentiment in this conversation.
Return JSON: {overall, customer_satisfaction, escalation_risk}"

SUGGEST RESPONSE:
"Based on this conversation, suggest a helpful staff response.
Consider: tone, context, resolution path."
```

---

## 11. API Reference

### 11.1 Complete Endpoint Map

```
Health & System
  GET    /health                              Public health check

Authentication
  POST   /auth/register                      Register new user
  POST   /auth/login                         Login (OAuth2 form)
  GET    /auth/me                            Get current user
  POST   /auth/refresh                       Refresh tokens

Contact & Newsletter
  POST   /contact                            Submit contact form
  GET    /contact                            List submissions (admin)
  PATCH  /contact/{id}/read                  Mark as read (admin)
  POST   /newsletter/subscribe               Subscribe to newsletter
  POST   /newsletter/unsubscribe             Unsubscribe
  GET    /newsletter/subscribers              List subscribers (admin)

Servers
  GET    /servers/iptv                        List IPTV servers
  POST   /servers/iptv                        Create IPTV server
  PUT    /servers/iptv/{id}                   Update IPTV server
  DELETE /servers/iptv/{id}                   Delete IPTV server
  GET    /servers/plex                        List Plex servers
  POST   /servers/plex                        Create Plex server
  PUT    /servers/plex/{id}                   Update Plex server
  DELETE /servers/plex/{id}                   Delete Plex server

Clients
  GET    /clients                             List clients (search, filter)
  GET    /clients/{id}                        Get client detail
  POST   /clients                             Create client
  PUT    /clients/{id}                        Update client
  DELETE /clients/{id}                        Delete client

Subscriptions
  GET    /subscriptions                       List subscriptions (filter)
  GET    /subscriptions/{id}                  Get subscription
  POST   /subscriptions                       Create subscription
  PUT    /subscriptions/{id}                  Update subscription
  DELETE /subscriptions/{id}                  Delete subscription
  GET    /subscriptions/expiring              Get expiring subscriptions
  POST   /subscriptions/{id}/renew            Renew subscription
  POST   /subscriptions/{id}/cancel           Cancel subscription

Payments
  GET    /payments                            List payments (filter)
  GET    /payments/{id}                       Get payment
  POST   /payments                            Create payment
  PUT    /payments/{id}                       Update payment
  DELETE /payments/{id}                       Delete payment

Tickets
  GET    /tickets                             List tickets (filter, search)
  GET    /tickets/{id}                        Get ticket detail
  POST   /tickets                             Create ticket
  PUT    /tickets/{id}                        Update ticket
  DELETE /tickets/clear-all                   Delete ALL tickets (admin)
  DELETE /tickets/{id}                        Delete single ticket
  POST   /tickets/{id}/close                  Close ticket
  POST   /tickets/{id}/link-client            Link to client
  POST   /tickets/{id}/link-member            Link to member
  POST   /tickets/{id}/sales-opportunity      Mark as sales opportunity
  POST   /tickets/import                      Bulk import tickets
  POST   /tickets/auto-link                   Auto-link to clients
  POST   /tickets/{id}/move-to-channels       Move ticket to channels
  GET    /tickets/{id}/notes                  Get ticket notes
  POST   /tickets/{id}/notes                  Create ticket note
  PUT    /tickets/{id}/notes/{note_id}        Update note
  DELETE /tickets/{id}/notes/{note_id}        Delete note

Follow-ups
  GET    /followups                           List follow-ups (filter)
  GET    /followups/{id}                      Get follow-up
  POST   /followups                           Create follow-up
  PUT    /followups/{id}                      Update follow-up
  DELETE /followups/{id}                      Delete follow-up
  POST   /followups/{id}/complete             Complete follow-up
  POST   /followups/{id}/reschedule           Reschedule follow-up
  GET    /followups/pending                   Get pending follow-ups
  GET    /followups/overdue                   Get overdue follow-ups

Dashboard
  GET    /dashboard/stats                     Dashboard statistics
  GET    /dashboard/alerts                    Active alerts
  GET    /dashboard/revenue                   Revenue by service
  GET    /dashboard/trend                     Monthly revenue trend
  GET    /dashboard/activity                  Activity feed

Plex Management
  POST   /plex/test-connection                Test Plex connection
  GET    /plex/{id}/info                      Server info
  GET    /plex/{id}/sessions                  Active sessions
  GET    /plex/{id}/users                     Server users
  POST   /plex/{id}/import-users              Import/sync users
  POST   /plex/{id}/invite                    Invite user
  POST   /plex/{id}/remove-user               Remove user
  GET    /plex/{id}/libraries                 Get libraries
  POST   /plex/{id}/sync-libraries            Sync libraries
  POST   /plex/{id}/sync                      Full server sync
  GET    /plex/{id}/health                    Health check
  GET    /plex/{id}/health/history            Health history
  GET    /plex/{id}/invitations               List invitations
  GET    /plex/activity                       Cross-server activity

Discord Integration
  GET    /discord/bot/status                  Bot connection status
  PUT    /discord/bot/settings                Update bot settings
  POST   /discord/bot/start                   Start bot
  POST   /discord/bot/stop                    Stop bot
  GET    /discord/guilds                      List connected guilds
  GET    /discord/guilds/{id}                 Guild details
  PUT    /discord/guilds/{id}                 Update guild settings
  POST   /discord/guilds/{id}/sync            Full guild sync
  GET    /discord/guilds/{id}/stats           Guild statistics
  GET    /discord/guilds/{id}/roles           Guild roles
  PUT    /discord/roles/{id}/flags            Update role flags
  POST   /discord/guilds/{id}/sync-roles      Sync roles
  GET    /discord/guilds/{id}/members         Guild members (filter)
  GET    /discord/guilds/{id}/member-stats    Member statistics
  POST   /discord/guilds/{id}/sync-members    Sync members
  POST   /discord/members/{id}/link-client    Link to client
  POST   /discord/members/{id}/create-client  Create client from member
  POST   /discord/guilds/{id}/import-vip      Bulk import VIP members
  GET    /discord/guilds/{id}/channels        Guild channels
  POST   /discord/guilds/{id}/sync-channels   Sync channels
  GET    /discord/stats                       Global Discord stats
  POST   /discord/sync                        Trigger sync
  POST   /discord/auto-link                   Auto-link tickets

Messages
  GET    /messages/ticket/{id}                Ticket messages (paginated)
  GET    /messages/ticket/{id}/stats          Message statistics
  POST   /messages/ticket/{id}/send           Send message
  GET    /messages/search                     Full-text search
  GET    /messages/search/suggestions         Search suggestions

AI
  GET    /ai/status                           AI availability status
  POST   /ai/configure                       Configure API key
  POST   /ai/summarize/{id}                  Summarize ticket
  POST   /ai/summarize/batch                 Batch summarize
  POST   /ai/issues/{id}                     Extract key issues
  POST   /ai/sentiment/{id}                  Analyze sentiment
  POST   /ai/suggest/{id}                    Suggest response
```

### 11.2 Response Patterns

```typescript
// Standard Success
{ "data": T }

// Paginated Response
{
  "items": T[],
  "total": number,
  "page": number,
  "per_page": number,
  "pages": number
}

// Message Response
{ "message": string }

// Error Response
{
  "detail": string | { "msg": string, "type": string }[]
}

// Token Response
{
  "access_token": string,
  "refresh_token": string,
  "token_type": "bearer",
  "expires_in": number  // seconds
}
```

---

## 12. Data Flow Diagrams

### 12.1 Ticket Lifecycle

```
Discord Channel Message
        │
        ▼
  ┌─────────────────┐
  │ Discord Bot      │
  │ on_message()     │
  └────────┬────────┘
           │
     ┌─────┴──────┐
     │ Is ticket   │──YES──> Sync to existing DiscordTicket
     │ channel?    │         │
     └─────┬──────┘         ├─ Store TicketMessage
           │ NO              ├─ Update needs_reply
           │                 └─ Update last_activity
     ┌─────┴──────────┐
     │ Is bot/staff?   │──YES──> Skip
     └─────┬──────────┘
           │ NO
     ┌─────┴──────────┐
     │ Needs attention?│──NO──> Skip (casual message)
     └─────┬──────────┘
           │ YES
     ┌─────┴──────────┐
     │ Auto-create    │
     │ DiscordTicket  │
     │ status: OPEN   │
     │ priority: MED  │
     └────────────────┘
           │
           ▼
  ┌────────────────────────────────────────┐
  │           Admin Dashboard               │
  │  ┌──────────┐    ┌──────────────────┐  │
  │  │ View     │    │ Actions:          │  │
  │  │ Ticket   │───>│ - Reply           │  │
  │  │ Detail   │    │ - Add Note        │  │
  │  │ + Chat   │    │ - Link to Client  │  │
  │  │          │    │ - AI Summarize    │  │
  │  └──────────┘    │ - Mark Sales Opp  │  │
  │                  │ - Close Ticket    │  │
  │                  └────────┬─────────┘  │
  │                           │             │
  │                  ┌────────┴─────────┐  │
  │                  │ Close Dialog      │  │
  │                  ├─ Move to Channels │  │
  │                  │  (status→resolved)│  │
  │                  ├─ Delete Forever   │  │
  │                  │  (type "DELETE")  │  │
  │                  └──────────────────┘  │
  └────────────────────────────────────────┘
```

### 12.2 Subscription Lifecycle

```
  ┌──────────────┐
  │ Create Client│ (manual / Discord import / Plex import)
  └──────┬───────┘
         │
  ┌──────┴───────┐
  │ Add Server   │ (IPTV or Plex)
  └──────┬───────┘
         │
  ┌──────┴──────────┐
  │ Create          │
  │ Subscription    │
  │ ├─ client_id    │
  │ ├─ server_id    │
  │ ├─ start_date   │
  │ ├─ end_date     │
  │ ├─ price        │
  │ └─ credentials  │
  └──────┬──────────┘
         │
    ┌────┴────┐
    │ ACTIVE  │
    └────┬────┘
         │
    ┌────┴────────────────────────────┐
    │                                 │
    ▼                                 ▼
┌─────────┐                    ┌──────────┐
│ EXPIRING│ (≤7 days)          │ Record   │
│ Alert   │                    │ Payment  │
└────┬────┘                    └──────────┘
     │
     ├──> Renew (extend end_date, new payment)
     │
     ├──> Cancel (status → CANCELLED)
     │
     └──> Expire (auto: status → EXPIRED)
```

### 12.3 Plex Management Flow

```
  ┌──────────────────┐
  │ Add Plex Server  │
  │ (URL + Token)    │
  └────────┬─────────┘
           │
  ┌────────┴─────────┐
  │ Test Connection  │ → PlexAPI connection
  └────────┬─────────┘
           │ Success
           ▼
  ┌────────────────────────────────┐
  │         Server Added           │
  │                                │
  │  ┌─────────┐ ┌──────────────┐ │
  │  │ Import  │ │ Sync         │ │
  │  │ Users   │ │ Libraries    │ │
  │  └────┬────┘ └──────┬───────┘ │
  │       │              │         │
  │  ┌────┴────────────┐ │         │
  │  │ PlexUser records│ │         │
  │  │ → Link to Client│ │         │
  │  └─────────────────┘ │         │
  │                      │         │
  │  ┌───────────────────┴──────┐  │
  │  │ Real-Time Monitoring     │  │
  │  │ ├── Active Sessions      │  │
  │  │ ├── Health Checks        │  │
  │  │ ├── Bandwidth Usage      │  │
  │  │ └── Transcode Stats      │  │
  │  └──────────────────────────┘  │
  │                                │
  │  ┌──────────────────────────┐  │
  │  │ User Management          │  │
  │  │ ├── Invite (email)       │  │
  │  │ ├── Remove Access        │  │
  │  │ └── Track Invitation     │  │
  │  └──────────────────────────┘  │
  └────────────────────────────────┘
```

---

## 13. State Management

### 13.1 Frontend State Architecture

```
State Management Approach: React Context + Local State
(No Redux/Zustand - intentionally lightweight)

┌─────────────────────────────────────────────┐
│              AuthContext (Global)             │
│  ├── user: User | null                       │
│  ├── isLoading: boolean                      │
│  ├── isAuthenticated: boolean                │
│  ├── login(email, password): Promise<void>   │
│  ├── logout(): void                          │
│  └── refreshUser(): Promise<void>            │
│                                              │
│  Storage: localStorage                       │
│  ├── access_token                            │
│  └── refresh_token                           │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│          Page-Level State (useState)         │
│                                              │
│  Data State:                                 │
│  ├── items: T[] (loaded from API)            │
│  ├── loading: boolean                        │
│  ├── error: string | null                    │
│  └── stats: DashboardStats | null            │
│                                              │
│  UI State:                                   │
│  ├── showModal: boolean                      │
│  ├── selectedItem: T | null                  │
│  ├── searchQuery: string                     │
│  ├── filters: { status, priority, etc. }     │
│  └── isSubmitting: boolean                   │
│                                              │
│  Pattern: useEffect → API call → setState    │
└─────────────────────────────────────────────┘
```

### 13.2 API Client Architecture

```typescript
// Base request function with auth handling
async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const token = getAccessToken()

    // Add auth header
    headers['Authorization'] = `Bearer ${token}`

    const response = await fetch(`/api${path}`, { ...options, headers })

    if (response.status === 401) {
        // Attempt token refresh
        const refreshed = await refreshAccessToken()
        if (refreshed) {
            // Retry original request with new token
            return request<T>(path, options)
        }
        // Refresh failed → clear tokens, throw
        clearTokens()
        throw new ApiError('Session expired', 401)
    }

    if (!response.ok) {
        throw new ApiError(await response.text(), response.status)
    }

    return response.json() as T
}
```

---

## 14. Security Architecture

### 14.1 Security Layers

```
┌──────────────────────────────────────────┐
│            Transport Security             │
│  - HTTPS via reverse proxy               │
│  - WebSocket upgrade support             │
└──────────────────────────────────────────┘
                    │
┌──────────────────────────────────────────┐
│           Network Security                │
│  - Docker bridge network isolation       │
│  - Only nginx exposed externally (51813) │
│  - Internal services use Docker DNS      │
└──────────────────────────────────────────┘
                    │
┌──────────────────────────────────────────┐
│         Application Security              │
│  - CORS: Configurable allowed origins    │
│  - JWT: HS256 with 32+ char secret       │
│  - Access tokens: 30 min TTL            │
│  - Refresh tokens: 7 day TTL            │
│  - Rate limiting: Discord sync cooldown  │
└──────────────────────────────────────────┘
                    │
┌──────────────────────────────────────────┐
│           Data Security                   │
│  - Password hashing: bcrypt (12 rounds)  │
│  - SQL injection: SQLAlchemy ORM         │
│  - Input validation: Pydantic schemas    │
│  - FK constraints: CASCADE/SET NULL      │
└──────────────────────────────────────────┘
                    │
┌──────────────────────────────────────────┐
│         Container Security                │
│  - Non-root users in production          │
│  - Read-only nginx config volume         │
│  - Named volumes for data persistence    │
│  - Multi-stage builds (smaller attack surface) │
└──────────────────────────────────────────┘
```

### 14.2 Authentication Security

| Measure | Implementation |
|---|---|
| Password hashing | bcrypt with 12 rounds |
| Token algorithm | HS256 (HMAC-SHA256) |
| Token expiry | 30 min access / 7 day refresh |
| Secret length | Minimum 32 characters |
| Password rules | 8+ chars, upper, lower, digit |
| Admin seeding | Environment-based default admin |
| Token storage | Client-side localStorage |
| Token refresh | Automatic on 401 response |

### 14.3 CORS Configuration

```python
CORSMiddleware(
    allow_origins=settings.cors_origins_list,  # From env
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Default: http://localhost:51813, http://localhost:3000
```

---

## 15. Performance & Optimization

### 15.1 Database Performance

| Optimization | Implementation |
|---|---|
| Connection pooling | pool_size=5, max_overflow=10 |
| Pool pre-ping | Validates connections before use |
| Async driver | asyncpg for non-blocking I/O |
| Indexes | Strategic indexes on FK columns, search fields |
| Full-text search | GIN index on tsvector for message search |
| JSON fields | PostgreSQL JSONB for flexible metadata |
| Cascade deletes | Database-level cascades reduce app queries |

### 15.2 Frontend Performance

| Optimization | Implementation |
|---|---|
| Build mode | Next.js standalone output |
| Dev mode | Turbopack for fast HMR |
| Skeleton loading | Prevents layout shift during data fetch |
| AnimatedCounter | `useInView` - animates only when visible |
| Image optimization | Next.js Image with remote patterns |
| Bundle size | Tree-shaking via App Router |
| Animation perf | Framer Motion spring physics (GPU-accelerated) |

### 15.3 API Performance

| Optimization | Implementation |
|---|---|
| Async endpoints | All database operations are async |
| Eager loading | selectinload for relationships |
| Pagination | Default page/per_page parameters |
| Query optimization | Select specific columns when possible |
| Background tasks | Discord bot runs as asyncio task |
| Health checks | Docker-level with configurable intervals |

---

## 16. Error Handling Strategy

### 16.1 Backend Error Handling

```python
# Standard HTTP exceptions
HTTPException(status_code=401, detail="Not authenticated")
HTTPException(status_code=403, detail="Admin access required")
HTTPException(status_code=404, detail="Resource not found")
HTTPException(status_code=409, detail="Email already registered")
HTTPException(status_code=422, detail="Validation error")

# Database errors
try:
    await db.flush()
except IntegrityError:
    await db.rollback()
    raise HTTPException(409, "Constraint violation")

# Session management (auto in dependency)
async def get_db():
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
```

### 16.2 Frontend Error Handling

```typescript
// API error class
class ApiError extends Error {
    status: number
    constructor(message: string, status: number)
}

// Page-level error handling pattern
try {
    setLoading(true)
    const data = await apiFunction()
    setItems(data)
} catch (err) {
    setError(err instanceof Error ? err.message : 'Unknown error')
    toast.error('Failed to load data')
} finally {
    setLoading(false)
}

// Modal submission pattern
try {
    setIsSubmitting(true)
    await createItem(formData)
    toast.success('Item created successfully')
    onSuccess()  // Close modal + refresh parent
} catch (err) {
    toast.error('Failed to create item')
    setFormError(err.message)
}
```

---

## 17. Testing Strategy

### 17.1 Testing Pyramid

```
                    ┌───────────┐
                    │    E2E    │  Playwright MCP
                    │  Testing  │  (Browser automation)
                    ├───────────┤
                    │Integration│  API endpoint testing
                    │  Testing  │  Database integration
                    ├───────────┤
                    │   Unit    │  Service logic
                    │  Testing  │  Utility functions
                    └───────────┘
```

### 17.2 E2E Testing with Playwright MCP

```
Test Scenarios:
├── Authentication
│   ├── Login with valid credentials
│   ├── Login with invalid credentials
│   └── Token refresh on 401
├── Dashboard
│   ├── Stats display correctly
│   ├── Charts render
│   └── Quick actions open modals
├── Tickets
│   ├── List tickets with filters
│   ├── Close ticket → Delete (type "DELETE")
│   ├── Close ticket → Move to Channels
│   └── Clear All tickets (type "DELETE ALL")
├── Subscriptions
│   ├── Create subscription
│   ├── Renew subscription
│   └── Cancel subscription
└── Plex
    ├── Test connection
    ├── View sessions
    └── Import users
```

---

## 18. Deployment Pipeline

### 18.1 Development Workflow

```
Developer Machine
       │
       ▼
  Code Changes (git)
       │
       ▼
  docker compose up --build
       │
       ├── PostgreSQL 16 (data persisted in named volume)
       ├── Alembic migrations (auto-run)
       ├── Backend (hot reload via uvicorn --reload)
       ├── Frontend (hot reload via Turbopack)
       └── Nginx (static config, read-only mount)
       │
       ▼
  Service available at port 51813
       │
       ▼
  Test via Playwright MCP or browser
```

### 18.2 Production Deployment

```
Build Phase:
  docker compose --profile production up --build

  Backend:
    - python:3.12-slim (production stage)
    - Non-root user (appuser, UID 1001)
    - uvicorn without --reload
    - Health check: GET /health

  Frontend:
    - node:20-alpine (production stage)
    - npm run build → standalone output
    - node server.js
    - Non-root user (appuser, UID 1001)
    - Health check: wget localhost:3000
```

### 18.3 Quick Commands Reference

```bash
# Start all services
docker compose up -d --build

# View logs
docker compose logs -f
docker compose logs -f backend
docker compose logs -f frontend

# Run migrations
docker compose exec backend alembic upgrade head

# Create new migration
docker compose exec backend alembic revision --autogenerate -m "description"

# Rollback migration
docker compose exec backend alembic downgrade -1

# Shell access
docker compose exec backend bash
docker compose exec frontend sh

# Full cleanup
docker compose down -v
```

---

## 19. Monitoring & Observability

### 19.1 Health Checks

| Service | Endpoint | Interval | Timeout | Retries |
|---|---|---|---|---|
| Backend | `GET /health` | 30s | 30s | 3 |
| Frontend | `wget localhost:3000` | 30s | 30s | 3 |
| Database | `pg_isready` | 5s | 5s | 5 |
| Plex Servers | `PlexService.health_check()` | On-demand | 10s | 1 |

### 19.2 Discord Bot Status

```python
DiscordBotSettings:
    connection_status: "connected" | "disconnected" | "error"
    last_connected_at: datetime
    is_enabled: boolean

# Status endpoint: GET /discord/bot/status
{
    "is_enabled": true,
    "connection_status": "connected",
    "last_connected_at": "2026-02-07T...",
    "guilds_count": 1,
    "uptime_seconds": 3600
}
```

### 19.3 Plex Server Health History

```python
PlexServerHealth:
    checked_at: datetime
    is_online: boolean
    response_time_ms: integer     # Connection latency
    plex_version: string          # Server version
    active_sessions: integer      # Current streams
    error_message: text           # If offline
```

### 19.4 Application Metrics (Dashboard)

```typescript
DashboardStats {
    total_clients: number
    active_subscriptions: number
    total_revenue: number
    month_revenue: number
    open_tickets: number
    pending_followups: number
    expiring_soon: number         // ≤7 days
    alerts_count: number
}
```

---

## 20. Appendix

### 20.1 Default Credentials

| Service | Username | Password |
|---|---|---|
| Admin Dashboard | admin@example.com | admin123 |
| PostgreSQL | (from .env) | (from .env) |

### 20.2 Port Mapping

| Service | Internal Port | External Port |
|---|---|---|
| Nginx | 80 | 51813 |
| Frontend | 3000 | - (internal only) |
| Backend | 8000 | - (internal only) |
| PostgreSQL | 5432 | - (internal only) |

### 20.3 Environment Variable Reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `DB_NAME` | Yes | - | PostgreSQL database name |
| `DB_USER` | Yes | - | PostgreSQL username |
| `DB_PASSWORD` | Yes | - | PostgreSQL password |
| `DATABASE_URL` | Yes | - | Full async connection string |
| `JWT_SECRET` | Yes | - | JWT signing secret (32+ chars) |
| `JWT_ALGORITHM` | No | HS256 | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | 30 | Access token TTL |
| `GATEWAY_PORT` | No | 3000 | Nginx external port |
| `CORS_ORIGINS` | No | localhost | Allowed origins |
| `DISCORD_BOT_TOKEN` | No | - | Discord bot token |
| `DISCORD_GUILD_ID` | No | - | Target Discord guild |
| `GEMINI_API_KEY` | No | - | Google Gemini API key |
| `ADMIN_EMAIL` | No | admin@example.com | Default admin email |
| `ADMIN_PASSWORD` | No | admin123 | Default admin password |
| `NODE_ENV` | No | development | Frontend environment |
| `NEXT_PUBLIC_API_URL` | No | /api | Frontend API base URL |

### 20.4 File Count Summary

| Directory | Files | Description |
|---|---|---|
| `backend/models/` | 5 | SQLAlchemy ORM models |
| `backend/schemas/` | 6 | Pydantic validation schemas |
| `backend/routes/` | 15 | FastAPI route handlers |
| `backend/services/` | 6 | Business logic services |
| `backend/discord_bot/` | 3 | Discord bot module |
| `backend/migrations/versions/` | 9 | Database migrations |
| `frontend/app/` | 18 | Next.js pages/layouts |
| `frontend/components/` | 30+ | React components |
| `frontend/lib/` | 3 | Utilities & API client |
| **Total** | **~100** | **Full application** |

### 20.5 Key Business Rules

1. **Subscription Expiry**: Subscriptions with `end_date ≤ today + 7 days` trigger "expiring soon" alerts
2. **Auto-Ticket Creation**: Non-staff, non-bot Discord messages with >4 chars that aren't casual (thanks, bye, ok, etc.) auto-create tickets
3. **Needs Reply Detection**: Customer messages in ticket channels set `needs_reply = true`; staff messages clear it
4. **Sales Pipeline**: Tickets can be marked as "sales opportunities" and tracked to "converted" status
5. **Client Auto-Linking**: Members/tickets are linked to clients by matching `discord_id`
6. **VIP Import**: Discord members with VIP roles can be bulk-imported as clients
7. **Plex User Sync**: Import detects removed users and updates status to `REMOVED`
8. **Payment Tracking**: Payments link to both clients (required) and subscriptions (optional, preserved on subscription deletion)
9. **Follow-Up Lifecycle**: pending → contacted → responded → converted/not_interested/no_response
10. **Ticket Close Options**: Delete permanently (with "DELETE" verification) or Move to Channels (status → resolved)

---

*Generated: 2026-02-07 | SubManager System Design v2.0*
