"""
Discord Integration API Routes.

Endpoints for:
- Bot management
- Guild configuration
- Sync operations
- Roles management (VIP/staff flags)
- Members management (search, link, create client)
- Channels overview
"""

import asyncio
from typing import Optional, List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from dependencies import get_current_admin_user
from models import User, DiscordBotSettings, DiscordGuild, DiscordMember, TicketStatus
from services import DiscordService

router = APIRouter(prefix="/discord", tags=["Discord"])


# ==================== Schemas ====================

class BotSettingsUpdate(BaseModel):
    """Bot settings update request."""
    bot_token: Optional[str] = None
    gemini_api_key: Optional[str] = None
    is_enabled: Optional[bool] = None
    global_auto_sync: Optional[bool] = None


class BotSettingsResponse(BaseModel):
    """Bot settings response."""
    is_enabled: bool
    connection_status: str
    last_connected_at: Optional[str]
    has_token: bool
    has_gemini_key: bool

    class Config:
        from_attributes = True


class GuildSettingsUpdate(BaseModel):
    """Guild settings update request."""
    ticket_channel_prefix: Optional[str] = None
    ticket_category_ids: Optional[List[str]] = None
    staff_role_ids: Optional[List[str]] = None
    auto_sync_enabled: Optional[bool] = None
    sync_on_close: Optional[bool] = None
    gemini_api_key: Optional[str] = None
    auto_summarize: Optional[bool] = None
    member_sync_enabled: Optional[bool] = None
    channel_sync_enabled: Optional[bool] = None
    auto_create_clients_for_vip: Optional[bool] = None


class GuildResponse(BaseModel):
    """Guild response."""
    id: str
    guild_id: str
    guild_name: str
    guild_icon: Optional[str]
    is_active: bool
    ticket_channel_prefix: str
    auto_sync_enabled: bool
    auto_summarize: bool
    total_tickets_synced: int
    total_messages_synced: int
    last_sync_at: Optional[str]

    class Config:
        from_attributes = True


class SyncRequest(BaseModel):
    """Sync request."""
    guild_id: Optional[str] = None
    channel_id: Optional[str] = None
    force_full: bool = False


class OverviewStatsResponse(BaseModel):
    """Overview statistics response."""
    total_guilds: int
    total_tickets: int
    open_tickets: int
    closed_tickets: int
    total_messages: int
    tickets_with_summary: int
    linked_tickets: int
    unlinked_tickets: int
    total_members: int = 0
    vip_members: int = 0
    total_roles: int = 0
    total_channels: int = 0
    clients_from_vip: int = 0


class DiscordRoleResponse(BaseModel):
    """Discord role response."""
    id: str
    role_id: str
    role_name: str
    color: Optional[int]
    position: int
    is_hoisted: bool
    is_managed: bool
    is_mentionable: bool
    member_count: int
    is_vip: bool
    is_staff: bool
    auto_create_client: bool

    class Config:
        from_attributes = True


class DiscordRoleUpdate(BaseModel):
    """Update role VIP/staff flags."""
    is_vip: Optional[bool] = None
    is_staff: Optional[bool] = None
    auto_create_client: Optional[bool] = None


class DiscordMemberResponse(BaseModel):
    """Discord member response."""
    id: str
    discord_id: str
    username: str
    display_name: Optional[str]
    avatar: Optional[str]
    is_bot: bool
    role_ids: Optional[list]
    is_vip: bool
    is_staff: bool
    is_in_guild: bool
    joined_at: Optional[str]
    left_at: Optional[str]
    client_id: Optional[str]
    client_name: Optional[str] = None

    class Config:
        from_attributes = True


class MemberStatsResponse(BaseModel):
    """Member statistics."""
    total: int
    in_guild: int
    vip: int
    staff: int
    bots: int
    linked_to_client: int
    unlinked: int


class DiscordChannelResponse(BaseModel):
    """Discord channel response."""
    id: str
    channel_id: str
    channel_name: str
    channel_type: str
    category_id: Optional[str]
    category_name: Optional[str]
    position: int
    topic: Optional[str]
    is_ticket_channel: bool
    is_monitored: bool

    class Config:
        from_attributes = True


class LinkClientRequest(BaseModel):
    """Link member to client request."""
    client_id: str


class ChannelSendMessageRequest(BaseModel):
    """Send a message to a Discord channel."""
    content: str


class ChannelSendMessageResponse(BaseModel):
    """Response from sending a channel message."""
    success: bool
    message_id: Optional[str] = None
    content: Optional[str] = None
    author_username: Optional[str] = None
    author_avatar: Optional[str] = None
    created_at: Optional[str] = None
    error: Optional[str] = None


# ==================== Bot Management ====================

@router.get("/bot/status", response_model=BotSettingsResponse)
async def get_bot_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get current bot status."""
    service = DiscordService(db)
    status = await service.get_bot_status()
    return BotSettingsResponse(**status)


@router.put("/bot/settings", response_model=BotSettingsResponse)
async def update_bot_settings(
    data: BotSettingsUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Update bot settings."""
    service = DiscordService(db)
    await service.update_bot_settings(
        bot_token=data.bot_token,
        gemini_api_key=data.gemini_api_key,
        is_enabled=data.is_enabled,
        global_auto_sync=data.global_auto_sync,
    )
    status = await service.get_bot_status()
    return BotSettingsResponse(**status)


@router.post("/bot/start")
async def start_bot(
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Start the Discord bot."""
    from config import settings as app_settings
    from discord_bot.bot import start_bot_instance, get_bot

    # Check if already running
    bot = await get_bot()
    if bot and bot._is_ready:
        return {"status": "already_running", "message": "Bot is already running"}

    # Get bot settings
    service = DiscordService(db)
    bot_settings = await service.get_bot_settings()

    if not bot_settings or not bot_settings.bot_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bot token not configured"
        )

    # Start bot in background using asyncio.create_task directly
    db_url = app_settings.database_url
    token = bot_settings.bot_token
    guild_id = app_settings.discord_guild_id or None

    async def start_bot_task():
        try:
            await start_bot_instance(
                db_url=db_url,
                token=token,
                guild_id=guild_id
            )
        except Exception as e:
            import traceback
            print(f"Bot start error: {e}")
            traceback.print_exc()

    # Create the task directly in the current event loop
    asyncio.create_task(start_bot_task())

    return {"status": "starting", "message": "Bot is starting..."}


@router.post("/bot/stop")
async def stop_bot(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Stop the Discord bot."""
    from discord_bot.bot import stop_bot_instance, get_bot

    bot = await get_bot()
    if not bot:
        return {"status": "not_running", "message": "Bot is not running"}

    await stop_bot_instance()
    return {"status": "stopped", "message": "Bot has been stopped"}


# ==================== Guild Management ====================

@router.get("/guilds", response_model=List[GuildResponse])
async def list_guilds(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """List all registered Discord guilds."""
    service = DiscordService(db)
    guilds = await service.get_guilds()

    return [
        GuildResponse(
            id=str(g.id),
            guild_id=g.guild_id,
            guild_name=g.guild_name,
            guild_icon=g.guild_icon,
            is_active=g.is_active,
            ticket_channel_prefix=g.ticket_channel_prefix,
            auto_sync_enabled=g.auto_sync_enabled,
            auto_summarize=g.auto_summarize,
            total_tickets_synced=g.total_tickets_synced,
            total_messages_synced=g.total_messages_synced,
            last_sync_at=g.last_sync_at.isoformat() if g.last_sync_at else None,
        )
        for g in guilds
    ]


@router.get("/guilds/{guild_id}")
async def get_guild(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get guild details with statistics."""
    service = DiscordService(db)
    guild = await service.get_guild(guild_id)

    if not guild:
        raise HTTPException(status_code=404, detail="Guild not found")

    stats = await service.get_guild_stats(guild_id)

    return {
        "id": str(guild.id),
        "guild_id": guild.guild_id,
        "guild_name": guild.guild_name,
        "guild_icon": guild.guild_icon,
        "is_active": guild.is_active,
        "bot_joined_at": guild.bot_joined_at.isoformat() if guild.bot_joined_at else None,
        "ticket_channel_prefix": guild.ticket_channel_prefix,
        "ticket_category_ids": guild.ticket_category_ids,
        "staff_role_ids": guild.staff_role_ids,
        "auto_sync_enabled": guild.auto_sync_enabled,
        "sync_on_close": guild.sync_on_close,
        "auto_summarize": guild.auto_summarize,
        "has_gemini_key": bool(guild.gemini_api_key),
        "member_sync_enabled": guild.member_sync_enabled,
        "channel_sync_enabled": guild.channel_sync_enabled,
        "auto_create_clients_for_vip": guild.auto_create_clients_for_vip,
        "total_members": guild.total_members,
        "vip_members": guild.vip_members,
        "last_member_sync_at": guild.last_member_sync_at.isoformat() if guild.last_member_sync_at else None,
        "last_role_sync_at": guild.last_role_sync_at.isoformat() if guild.last_role_sync_at else None,
        "last_channel_sync_at": guild.last_channel_sync_at.isoformat() if guild.last_channel_sync_at else None,
        **stats,
    }


@router.put("/guilds/{guild_id}")
async def update_guild(
    guild_id: str,
    data: GuildSettingsUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Update guild settings."""
    service = DiscordService(db)
    guild = await service.update_guild_settings(
        guild_id=guild_id,
        ticket_channel_prefix=data.ticket_channel_prefix,
        ticket_category_ids=data.ticket_category_ids,
        staff_role_ids=data.staff_role_ids,
        auto_sync_enabled=data.auto_sync_enabled,
        sync_on_close=data.sync_on_close,
        gemini_api_key=data.gemini_api_key,
        auto_summarize=data.auto_summarize,
        member_sync_enabled=data.member_sync_enabled,
        channel_sync_enabled=data.channel_sync_enabled,
        auto_create_clients_for_vip=data.auto_create_clients_for_vip,
    )

    if not guild:
        raise HTTPException(status_code=404, detail="Guild not found")

    return {"status": "success", "message": "Guild settings updated"}


# ==================== Roles Management ====================

@router.get("/guilds/{guild_id}/roles", response_model=List[DiscordRoleResponse])
async def get_guild_roles(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """List all roles for a guild."""
    service = DiscordService(db)
    roles = await service.get_guild_roles(guild_id)
    return [
        DiscordRoleResponse(
            id=str(r.id),
            role_id=r.role_id,
            role_name=r.role_name,
            color=r.color,
            position=r.position,
            is_hoisted=r.is_hoisted,
            is_managed=r.is_managed,
            is_mentionable=r.is_mentionable,
            member_count=r.member_count,
            is_vip=r.is_vip,
            is_staff=r.is_staff,
            auto_create_client=r.auto_create_client,
        )
        for r in roles
    ]


@router.patch("/guilds/{guild_id}/roles/{role_id}")
async def update_role_flags(
    guild_id: str,
    role_id: str,
    data: DiscordRoleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Update role VIP/staff/auto_create flags."""
    service = DiscordService(db)
    role = await service.update_role_flags(guild_id, role_id, data.dict(exclude_none=True))
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    return {"status": "success", "message": f"Role {role.role_name} updated"}


@router.post("/guilds/{guild_id}/roles/sync")
async def sync_guild_roles(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Trigger role sync from Discord."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(status_code=400, detail="Bot is not running")

    async def do_sync():
        try:
            result = await bot.sync_guild_roles(guild_id)
            print(f"[Sync API] Role sync complete: {result}")
        except Exception as e:
            print(f"[Sync API] Role sync error: {e}")

    asyncio.create_task(do_sync())
    return {"status": "syncing", "message": "Role sync started"}


# ==================== Members Management ====================

@router.get("/guilds/{guild_id}/members", response_model=List[DiscordMemberResponse])
async def get_guild_members(
    guild_id: str,
    search: Optional[str] = None,
    is_vip: Optional[bool] = None,
    is_staff: Optional[bool] = None,
    has_client: Optional[bool] = None,
    in_guild: Optional[bool] = None,
    is_bot: Optional[bool] = None,
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """List members with filters and pagination."""
    service = DiscordService(db)
    members = await service.get_guild_members(
        guild_id=guild_id,
        search=search,
        is_vip=is_vip,
        is_staff=is_staff,
        has_client=has_client,
        in_guild=in_guild,
        is_bot=is_bot,
        limit=limit,
        offset=offset,
    )
    return [
        DiscordMemberResponse(
            id=str(m.id),
            discord_id=m.discord_id,
            username=m.username,
            display_name=m.display_name,
            avatar=m.avatar,
            is_bot=m.is_bot,
            role_ids=m.role_ids,
            is_vip=m.is_vip,
            is_staff=m.is_staff,
            is_in_guild=m.is_in_guild,
            joined_at=m.joined_at.isoformat() if m.joined_at else None,
            left_at=m.left_at.isoformat() if m.left_at else None,
            client_id=str(m.client_id) if m.client_id else None,
            client_name=m.client.name if m.client else None,
        )
        for m in members
    ]


@router.get("/guilds/{guild_id}/members/stats", response_model=MemberStatsResponse)
async def get_member_stats(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get member statistics for a guild."""
    service = DiscordService(db)
    stats = await service.get_member_stats(guild_id)
    return MemberStatsResponse(**stats)


@router.post("/guilds/{guild_id}/members/sync")
async def sync_guild_members(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Trigger member sync from Discord."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(status_code=400, detail="Bot is not running")

    async def do_sync():
        try:
            result = await bot.sync_guild_members(guild_id)
            print(f"[Sync API] Member sync complete: {result}")
        except Exception as e:
            print(f"[Sync API] Member sync error: {e}")

    asyncio.create_task(do_sync())
    return {"status": "syncing", "message": "Member sync started"}


@router.post("/guilds/{guild_id}/members/{member_id}/link-client")
async def link_member_to_client(
    guild_id: str,
    member_id: str,
    data: LinkClientRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Manually link a member to an existing client."""
    service = DiscordService(db)
    result = await service.link_member_to_client(guild_id, member_id, data.client_id)
    if not result:
        raise HTTPException(status_code=404, detail="Member not found")
    return {"status": "success", "message": "Member linked to client"}


@router.post("/guilds/{guild_id}/members/{member_id}/create-client")
async def create_client_for_member(
    guild_id: str,
    member_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Create a new client from a Discord member."""
    service = DiscordService(db)
    result = await service.create_client_for_member(guild_id, member_id)
    if not result:
        raise HTTPException(status_code=404, detail="Member not found")
    return {
        "status": "success",
        "message": f"Client '{result['client_name']}' created",
        "client_id": result["client_id"],
    }


@router.post("/guilds/{guild_id}/members/import-vip")
async def import_vip_members_as_clients(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Auto-import all VIP members who don't have a linked client as new clients."""
    service = DiscordService(db)
    result = await service.import_vip_as_clients(guild_id)
    return result


# ==================== Channels Management ====================

@router.get("/guilds/{guild_id}/channels", response_model=List[DiscordChannelResponse])
async def get_guild_channels(
    guild_id: str,
    channel_type: Optional[str] = None,
    is_ticket: Optional[bool] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """List all channels for a guild."""
    service = DiscordService(db)
    channels = await service.get_guild_channels(guild_id, channel_type, is_ticket)
    return [
        DiscordChannelResponse(
            id=str(c.id),
            channel_id=c.channel_id,
            channel_name=c.channel_name,
            channel_type=c.channel_type,
            category_id=c.category_id,
            category_name=c.category_name,
            position=c.position,
            topic=c.topic,
            is_ticket_channel=c.is_ticket_channel,
            is_monitored=c.is_monitored,
        )
        for c in channels
    ]


@router.post("/guilds/{guild_id}/channels/sync")
async def sync_guild_channels(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Trigger channel sync from Discord."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(status_code=400, detail="Bot is not running")

    async def do_sync():
        try:
            result = await bot.sync_guild_channels(guild_id)
            print(f"[Sync API] Channel sync complete: {result}")
        except Exception as e:
            print(f"[Sync API] Channel sync error: {e}")

    asyncio.create_task(do_sync())
    return {"status": "syncing", "message": "Channel sync started"}


@router.post("/guilds/{guild_id}/channels/{channel_id}/send", response_model=ChannelSendMessageResponse)
async def send_channel_message(
    guild_id: str,
    channel_id: str,
    data: ChannelSendMessageRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Send a message to a Discord channel via the bot."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Discord bot is not running. Start the bot first."
        )

    try:
        msg_data = await bot.send_message(channel_id, data.content)
        return ChannelSendMessageResponse(
            success=True,
            message_id=msg_data["id"],
            content=msg_data["content"],
            author_username=msg_data.get("author_username"),
            author_avatar=msg_data.get("author_avatar"),
            created_at=msg_data.get("created_at"),
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to send: {str(e)}")


@router.get("/guilds/{guild_id}/channels/{channel_id}/messages")
async def get_channel_messages(
    guild_id: str,
    channel_id: str,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user),
):
    """Fetch recent messages from a Discord channel via the bot."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Discord bot is not running"
        )

    try:
        import re

        channel = bot.get_channel(int(channel_id))
        if not channel:
            channel = await bot.fetch_channel(int(channel_id))

        if not hasattr(channel, 'history'):
            raise HTTPException(status_code=400, detail="Channel does not support messages")

        # Build a member lookup cache for resolving mentions
        discord_guild = getattr(channel, 'guild', None)
        member_cache: dict[str, str] = {}  # discord_id -> display_name

        # Pre-load DB members for mention resolution
        from sqlalchemy import select as sa_select
        db_guild_result = await db.execute(
            sa_select(DiscordGuild).where(DiscordGuild.guild_id == guild_id)
        )
        db_guild = db_guild_result.scalar_one_or_none()

        # Collect all user IDs mentioned across messages to batch-query DB
        db_members_cache: dict[str, str] = {}
        if db_guild:
            db_members_result = await db.execute(
                sa_select(DiscordMember.discord_id, DiscordMember.display_name, DiscordMember.username)
                .where(DiscordMember.guild_id == db_guild.id)
            )
            for row in db_members_result.all():
                db_members_cache[row[0]] = row[1] or row[2]

        def resolve_mentions(content: str, msg_mentions=None) -> str:
            """Replace <@user_id> and <@!user_id> with @display_name."""
            if not content:
                return content

            # First, use the message's own mentions list (most reliable)
            if msg_mentions:
                for user in msg_mentions:
                    display = user.display_name or user.name
                    content = content.replace(f"<@{user.id}>", f"@{display}")
                    content = content.replace(f"<@!{user.id}>", f"@{display}")

            # For any remaining unresolved mentions, try guild cache or db
            def replace_mention(match):
                user_id = match.group(1)
                # Check local cache first
                if user_id in member_cache:
                    return f"@{member_cache[user_id]}"
                # Try guild member lookup via Discord.py
                if discord_guild:
                    member = discord_guild.get_member(int(user_id))
                    if member:
                        name = member.display_name or member.name
                        member_cache[user_id] = name
                        return f"@{name}"
                # Try database member lookup
                if user_id in db_members_cache:
                    name = db_members_cache[user_id]
                    member_cache[user_id] = name
                    return f"@{name}"
                member_cache[user_id] = f"User#{user_id[-4:]}"
                return f"@User#{user_id[-4:]}"

            content = re.sub(r"<@!?(\d+)>", replace_mention, content)

            # Also resolve role mentions <@&role_id>
            def replace_role_mention(match):
                role_id = match.group(1)
                if discord_guild:
                    role = discord_guild.get_role(int(role_id))
                    if role:
                        return f"@{role.name}"
                return f"@role"

            content = re.sub(r"<@&(\d+)>", replace_role_mention, content)

            # Resolve channel mentions <#channel_id>
            def replace_channel_mention(match):
                ch_id = match.group(1)
                ch = bot.get_channel(int(ch_id))
                if ch:
                    return f"#{getattr(ch, 'name', ch_id)}"
                return f"#channel"

            content = re.sub(r"<#(\d+)>", replace_channel_mention, content)

            return content

        messages = []
        async for msg in channel.history(limit=min(limit, 100)):
            resolved_content = resolve_mentions(msg.content, msg.mentions)
            messages.append({
                "id": str(msg.id),
                "content": resolved_content,
                "author_id": str(msg.author.id),
                "author_username": str(msg.author.name),
                "author_display_name": msg.author.display_name,
                "author_avatar": str(msg.author.avatar.url) if msg.author.avatar else None,
                "is_bot": msg.author.bot,
                "created_at": msg.created_at.isoformat(),
                "edited_at": msg.edited_at.isoformat() if msg.edited_at else None,
                "attachments": [
                    {"id": str(a.id), "filename": a.filename, "url": a.url, "size": a.size}
                    for a in msg.attachments
                ],
                "embeds": len(msg.embeds) > 0,
            })

        messages.reverse()  # Chronological order (oldest first)

        return {
            "messages": messages,
            "channel_id": channel_id,
            "channel_name": getattr(channel, 'name', 'Unknown'),
            "total": len(messages),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch messages: {str(e)}")


# ==================== Full Sync ====================

@router.post("/guilds/{guild_id}/full-sync")
async def trigger_full_guild_sync(
    guild_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Trigger full guild sync (roles + members + channels + tickets)."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(status_code=400, detail="Bot is not running")

    async def do_sync():
        try:
            result = await bot.full_guild_sync(guild_id)
            print(f"[Sync API] Full sync complete: {result}")
        except Exception as e:
            print(f"[Sync API] Full sync error: {e}")

    asyncio.create_task(do_sync())
    return {"status": "syncing", "message": "Full guild sync started (roles, members, channels, tickets)"}


# ==================== Sync Operations (Legacy) ====================

@router.post("/sync")
async def trigger_sync(
    data: SyncRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Trigger a sync operation."""
    from discord_bot.bot import get_bot

    bot = await get_bot()
    if not bot or not bot._is_ready:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bot is not running. Start the bot first."
        )

    if data.channel_id:
        # Sync single channel - use asyncio.create_task directly
        async def sync_channel():
            try:
                ticket = await bot.sync_single_ticket(data.channel_id)
                print(f"[Sync API] Channel sync complete: {data.channel_id} -> {'success' if ticket else 'no ticket'}")
            except Exception as e:
                print(f"[Sync API] Channel sync error: {e}")
                import traceback
                traceback.print_exc()

        asyncio.create_task(sync_channel())
        return {"status": "syncing", "message": f"Syncing channel {data.channel_id}"}

    elif data.guild_id:
        # Sync all tickets in guild - use asyncio.create_task directly
        async def sync_guild():
            try:
                result = await bot.sync_guild_tickets(data.guild_id, force_full=data.force_full)
                print(f"[Sync API] Guild sync complete: {result}")
            except Exception as e:
                print(f"[Sync API] Guild sync error: {e}")
                import traceback
                traceback.print_exc()

        asyncio.create_task(sync_guild())
        return {"status": "syncing", "message": f"Syncing guild {data.guild_id}"}

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Must provide guild_id or channel_id"
        )


@router.post("/auto-link")
async def auto_link_tickets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Auto-link tickets to clients based on Discord ID."""
    service = DiscordService(db)
    result = await service.auto_link_tickets_to_clients()
    return {
        "status": "success",
        "linked": result["linked"],
        "total_unlinked": result["total_unlinked"],
        "message": f"Linked {result['linked']} tickets to clients"
    }


# ==================== Statistics ====================

@router.get("/stats", response_model=OverviewStatsResponse)
async def get_discord_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_admin_user)
):
    """Get Discord integration overview statistics."""
    service = DiscordService(db)
    stats = await service.get_overview_stats()
    return OverviewStatsResponse(**stats)
