"""
Plex Service for managing Plex server integrations.

This service handles all Plex API interactions including:
- Server connection testing
- User management (import, invite, remove)
- Session monitoring
- Library syncing
- Health checks
"""

import asyncio
import time
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any, Tuple
from uuid import UUID
import logging

import httpx
from plexapi.server import PlexServer as PlexAPIServer
from plexapi.myplex import MyPlexAccount
from plexapi.exceptions import Unauthorized, NotFound, BadRequest
from sqlalchemy import select, delete, and_
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    PlexServer,
    PlexUser,
    PlexSession,
    PlexLibrary,
    PlexServerHealth,
    PlexInvitation,
    PlexUserStatus,
    PlexInvitationStatus,
    Client,
)

logger = logging.getLogger(__name__)


class PlexConnectionResult:
    """Result of a Plex connection test."""

    def __init__(
        self,
        success: bool,
        message: str,
        server_name: Optional[str] = None,
        machine_id: Optional[str] = None,
        plex_version: Optional[str] = None,
        response_time_ms: Optional[int] = None,
    ):
        self.success = success
        self.message = message
        self.server_name = server_name
        self.machine_id = machine_id
        self.plex_version = plex_version
        self.response_time_ms = response_time_ms

    def to_dict(self) -> Dict[str, Any]:
        return {
            "success": self.success,
            "message": self.message,
            "server_name": self.server_name,
            "machine_id": self.machine_id,
            "plex_version": self.plex_version,
            "response_time_ms": self.response_time_ms,
        }


class PlexServerInfo:
    """Detailed information about a Plex server."""

    def __init__(
        self,
        name: str,
        machine_id: str,
        version: str,
        platform: str,
        platform_version: str,
        owned: bool,
        online: bool,
        library_count: int,
        active_sessions: int,
    ):
        self.name = name
        self.machine_id = machine_id
        self.version = version
        self.platform = platform
        self.platform_version = platform_version
        self.owned = owned
        self.online = online
        self.library_count = library_count
        self.active_sessions = active_sessions

    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "machine_id": self.machine_id,
            "version": self.version,
            "platform": self.platform,
            "platform_version": self.platform_version,
            "owned": self.owned,
            "online": self.online,
            "library_count": self.library_count,
            "active_sessions": self.active_sessions,
        }


class PlexService:
    """Service for Plex server management operations."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.timeout = 30  # seconds

    def _get_plex_connection(
        self, server_url: str, token: str
    ) -> Tuple[Optional[PlexAPIServer], Optional[str]]:
        """
        Create a connection to a Plex server.

        Returns:
            Tuple of (PlexAPIServer, error_message)
        """
        try:
            # Ensure URL format
            if not server_url.startswith(("http://", "https://")):
                server_url = f"http://{server_url}"

            plex = PlexAPIServer(server_url, token, timeout=self.timeout)
            return plex, None
        except Unauthorized:
            return None, "Invalid Plex token or unauthorized access"
        except NotFound:
            return None, "Plex server not found at the specified URL"
        except Exception as e:
            logger.error(f"Failed to connect to Plex server: {e}")
            return None, f"Connection failed: {str(e)}"

    async def test_connection(
        self, server_url: str, token: str
    ) -> PlexConnectionResult:
        """
        Test connection to a Plex server.

        Args:
            server_url: The Plex server URL
            token: The Plex authentication token

        Returns:
            PlexConnectionResult with connection details
        """
        start_time = time.time()

        # Run the blocking Plex API call in a thread pool
        loop = asyncio.get_event_loop()
        plex, error = await loop.run_in_executor(
            None, self._get_plex_connection, server_url, token
        )

        response_time = int((time.time() - start_time) * 1000)

        if error:
            return PlexConnectionResult(
                success=False,
                message=error,
                response_time_ms=response_time,
            )

        return PlexConnectionResult(
            success=True,
            message="Connection successful",
            server_name=plex.friendlyName,
            machine_id=plex.machineIdentifier,
            plex_version=plex.version,
            response_time_ms=response_time,
        )

    async def get_server_info(self, server_id: UUID) -> Optional[PlexServerInfo]:
        """
        Get detailed information about a Plex server.

        Args:
            server_id: The database ID of the Plex server

        Returns:
            PlexServerInfo or None if server not found
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return None

        # Connect to Plex
        loop = asyncio.get_event_loop()
        plex, error = await loop.run_in_executor(
            None, self._get_plex_connection, server.server_url, server.plex_token
        )

        if error:
            return None

        try:
            sessions = plex.sessions()
            libraries = plex.library.sections()

            return PlexServerInfo(
                name=plex.friendlyName,
                machine_id=plex.machineIdentifier,
                version=plex.version,
                platform=plex.platform,
                platform_version=plex.platformVersion,
                owned=plex.myPlexSubscription,
                online=True,
                library_count=len(libraries),
                active_sessions=len(sessions),
            )
        except Exception as e:
            logger.error(f"Failed to get server info: {e}")
            return None

    async def get_active_sessions(
        self, server_id: UUID
    ) -> Tuple[List[Dict[str, Any]], Optional[str]]:
        """
        Get all active streaming sessions from a Plex server.

        Args:
            server_id: The database ID of the Plex server

        Returns:
            Tuple of (list of session dicts, error_message)
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return [], "Server not found or token not configured"

        # Connect to Plex
        loop = asyncio.get_event_loop()
        plex, error = await loop.run_in_executor(
            None, self._get_plex_connection, server.server_url, server.plex_token
        )

        if error:
            return [], error

        try:
            sessions = plex.sessions()
            session_list = []

            for session in sessions:
                try:
                    # Get user info
                    user = session.usernames[0] if session.usernames else "Unknown"
                    user_thumb = None

                    # Get media info
                    media_type = session.type
                    grandparent_title = getattr(session, "grandparentTitle", None)
                    parent_title = getattr(session, "parentTitle", None)

                    # Get player info
                    player = session.players[0] if session.players else None

                    # Get transcode info
                    transcode = session.transcodeSessions[0] if session.transcodeSessions else None

                    # Determine transcode decision
                    if transcode:
                        transcode_decision = getattr(transcode, "videoDecision", None) or "direct play"
                    else:
                        transcode_decision = "direct play"

                    # Get duration safely
                    duration = getattr(session, "duration", 0) or 0
                    view_offset = getattr(session, "viewOffset", 0) or 0

                    session_data = {
                        "session_key": str(session.sessionKey),
                        "plex_user_id": str(user),
                        "username": user,
                        "user_thumb": user_thumb,
                        "media_title": session.title,
                        "media_type": media_type,
                        "grandparent_title": grandparent_title,
                        "parent_title": parent_title,
                        "media_thumb": getattr(session, "thumbUrl", None),
                        "year": getattr(session, "year", None),
                        "duration_ms": duration,
                        "view_offset_ms": view_offset,
                        "player_state": player.state if player else "unknown",
                        "player_device": player.device if player else "Unknown",
                        "player_platform": player.platform if player else "Unknown",
                        "player_product": player.product if player else "Unknown",
                        "player_address": getattr(player, "address", None) if player else None,
                        "transcode_decision": transcode_decision,
                        "video_decision": getattr(transcode, "videoDecision", None) if transcode else None,
                        "audio_decision": getattr(transcode, "audioDecision", None) if transcode else None,
                        "transcode_hw_encoding": bool(getattr(transcode, "transcodeHwEncoding", False)) if transcode else False,
                        "bandwidth_kbps": getattr(session, "bandwidth", None),
                        "progress_percent": (
                            min(100.0, (view_offset / duration) * 100)
                            if duration > 0
                            else 0.0
                        ),
                    }
                    session_list.append(session_data)
                except Exception as session_err:
                    logger.warning(f"Failed to parse session: {session_err}")
                    continue

            # Update sessions in database
            await self._sync_sessions_to_db(server_id, session_list)

            return session_list, None
        except Exception as e:
            logger.error(f"Failed to get sessions: {e}")
            return [], str(e)

    async def _sync_sessions_to_db(
        self, server_id: UUID, sessions: List[Dict[str, Any]]
    ) -> None:
        """Sync active sessions to database."""
        # Delete old sessions for this server
        await self.db.execute(
            delete(PlexSession).where(PlexSession.plex_server_id == server_id)
        )

        # Add current sessions
        now = datetime.utcnow()
        for session_data in sessions:
            session = PlexSession(
                plex_server_id=server_id,
                session_key=str(session_data["session_key"]),
                plex_user_id=session_data.get("plex_user_id", "unknown"),
                username=session_data["username"],
                user_thumb=session_data.get("user_thumb"),
                media_title=session_data["media_title"],
                media_type=session_data["media_type"],
                grandparent_title=session_data.get("grandparent_title"),
                parent_title=session_data.get("parent_title"),
                media_thumb=session_data.get("media_thumb"),
                year=session_data.get("year"),
                duration_ms=session_data.get("duration_ms", 0),
                view_offset_ms=session_data.get("view_offset_ms", 0),
                player_state=session_data.get("player_state", "playing"),
                player_device=session_data.get("player_device", "Unknown"),
                player_platform=session_data.get("player_platform", "Unknown"),
                player_product=session_data.get("player_product", "Unknown"),
                player_address=session_data.get("player_address"),
                transcode_decision=session_data.get("transcode_decision", "direct play"),
                video_decision=session_data.get("video_decision"),
                audio_decision=session_data.get("audio_decision"),
                transcode_hw_encoding=session_data.get("transcode_hw_encoding", False),
                bandwidth_kbps=session_data.get("bandwidth_kbps"),
                started_at=now,
                last_updated=now,
            )
            self.db.add(session)

        await self.db.commit()

    async def get_server_users(
        self, server_id: UUID
    ) -> Tuple[List[Dict[str, Any]], Optional[str]]:
        """
        Get all users who have access to a Plex server.

        Args:
            server_id: The database ID of the Plex server

        Returns:
            Tuple of (list of user dicts, error_message)
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return [], "Server not found or token not configured"

        # Connect to Plex
        loop = asyncio.get_event_loop()
        plex, error = await loop.run_in_executor(
            None, self._get_plex_connection, server.server_url, server.plex_token
        )

        if error:
            return [], error

        try:
            # Get MyPlex account to access shared users
            account = plex.myPlexAccount()
            users = account.users()

            user_list = []
            for user in users:
                # Get shared servers for this user - only for THIS specific server
                shared_libraries = []
                for server_share in user.servers:
                    if server_share.machineIdentifier == plex.machineIdentifier:
                        try:
                            sections = [s.key for s in server_share.sections()] if hasattr(server_share, 'sections') else []
                        except Exception:
                            sections = []
                        shared_libraries.append({
                            "name": server_share.name,
                            "owned": server_share.owned,
                            "sections": sections,
                        })

                # CRITICAL FIX: Only include users who have access to THIS server
                # If the user has no shared_libraries for this server, skip them
                if not shared_libraries:
                    continue

                user_data = {
                    "plex_user_id": str(user.id),
                    "username": user.username or user.title,
                    "email": user.email,
                    "thumb": user.thumb,
                    "is_home_user": user.home,
                    "is_admin": False,
                    "is_guest": user.guest if hasattr(user, "guest") else False,
                    "shared_libraries": shared_libraries,
                }
                user_list.append(user_data)

            return user_list, None
        except Exception as e:
            logger.error(f"Failed to get users: {e}")
            return [], str(e)

    async def import_users(
        self,
        server_id: UUID,
        create_clients: bool = False,
    ) -> Tuple[int, int, Optional[str]]:
        """
        Import users from a Plex server into the database.

        Args:
            server_id: The database ID of the Plex server
            create_clients: Whether to create Client records for imported users

        Returns:
            Tuple of (imported_count, updated_count, error_message)
        """
        users, error = await self.get_server_users(server_id)
        if error:
            return 0, 0, error

        imported = 0
        updated = 0

        for user_data in users:
            # Check if user already exists
            result = await self.db.execute(
                select(PlexUser).where(
                    and_(
                        PlexUser.plex_server_id == server_id,
                        PlexUser.plex_user_id == user_data["plex_user_id"],
                    )
                )
            )
            existing_user = result.scalar_one_or_none()

            if existing_user:
                # Update existing user
                existing_user.username = user_data["username"]
                existing_user.email = user_data.get("email")
                existing_user.thumb = user_data.get("thumb")
                existing_user.is_home_user = user_data.get("is_home_user", False)
                existing_user.is_guest = user_data.get("is_guest", False)
                existing_user.shared_libraries = user_data.get("shared_libraries")
                updated += 1
            else:
                # Create new user
                plex_user = PlexUser(
                    plex_server_id=server_id,
                    plex_user_id=user_data["plex_user_id"],
                    username=user_data["username"],
                    email=user_data.get("email"),
                    thumb=user_data.get("thumb"),
                    is_home_user=user_data.get("is_home_user", False),
                    is_admin=user_data.get("is_admin", False),
                    is_guest=user_data.get("is_guest", False),
                    shared_libraries=user_data.get("shared_libraries"),
                    status=PlexUserStatus.ACTIVE.value,
                )
                self.db.add(plex_user)
                imported += 1

                # Optionally create client
                if create_clients and user_data.get("email"):
                    # Check if client with this email exists
                    client_result = await self.db.execute(
                        select(Client).where(Client.email == user_data["email"])
                    )
                    existing_client = client_result.scalar_one_or_none()

                    if not existing_client:
                        client = Client(
                            name=user_data["username"],
                            email=user_data["email"],
                            status="active",
                        )
                        self.db.add(client)
                        await self.db.flush()
                        plex_user.client_id = client.id

        # Remove users who no longer have access to this server
        # Get all plex_user_ids that currently have access
        current_plex_user_ids = {u["plex_user_id"] for u in users}

        # Find DB users for this server that are NOT in the current access list
        all_db_users_result = await self.db.execute(
            select(PlexUser).where(
                and_(
                    PlexUser.plex_server_id == server_id,
                    PlexUser.status == PlexUserStatus.ACTIVE.value,
                )
            )
        )
        all_db_users = all_db_users_result.scalars().all()

        for db_user in all_db_users:
            if db_user.plex_user_id not in current_plex_user_ids:
                db_user.status = PlexUserStatus.REMOVED.value
                db_user.shared_libraries = None

        await self.db.commit()

        # Update server sync timestamp
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()
        if server:
            server.last_sync_at = datetime.utcnow()
            await self.db.commit()

        return imported, updated, None

    async def invite_user(
        self,
        server_id: UUID,
        email: str,
        library_ids: Optional[List[str]] = None,
        client_id: Optional[UUID] = None,
    ) -> Tuple[bool, str]:
        """
        Invite a user to share a Plex server.

        Args:
            server_id: The database ID of the Plex server
            email: Email address to invite
            library_ids: List of library section IDs to share (None = all)
            client_id: Optional client ID to link the invitation to

        Returns:
            Tuple of (success, message)
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return False, "Server not found or token not configured"

        # Create invitation record
        invitation = PlexInvitation(
            plex_server_id=server_id,
            client_id=client_id,
            email=email,
            shared_libraries={"library_ids": library_ids} if library_ids else None,
            status=PlexInvitationStatus.PENDING.value,
            invited_at=datetime.utcnow(),
            expires_at=datetime.utcnow() + timedelta(days=7),
        )
        self.db.add(invitation)
        await self.db.commit()

        # Attempt to send invitation via Plex API
        try:
            loop = asyncio.get_event_loop()
            plex, error = await loop.run_in_executor(
                None, self._get_plex_connection, server.server_url, server.plex_token
            )

            if error:
                invitation.status = PlexInvitationStatus.FAILED.value
                invitation.error_message = error
                await self.db.commit()
                return False, error

            account = plex.myPlexAccount()

            # Get library sections if specified
            sections = None
            if library_ids:
                all_sections = plex.library.sections()
                sections = [s for s in all_sections if str(s.key) in library_ids]

            # Send invitation
            account.inviteFriend(
                email,
                plex,
                sections=sections,
            )

            invitation.status = PlexInvitationStatus.PENDING.value
            await self.db.commit()

            return True, f"Invitation sent to {email}"
        except BadRequest as e:
            invitation.status = PlexInvitationStatus.FAILED.value
            invitation.error_message = str(e)
            await self.db.commit()
            return False, f"Failed to send invitation: {e}"
        except Exception as e:
            invitation.status = PlexInvitationStatus.FAILED.value
            invitation.error_message = str(e)
            await self.db.commit()
            logger.error(f"Failed to invite user: {e}")
            return False, str(e)

    async def remove_user(
        self,
        server_id: UUID,
        plex_user_id: str,
    ) -> Tuple[bool, str]:
        """
        Remove a user's access from a Plex server.

        Args:
            server_id: The database ID of the Plex server
            plex_user_id: The Plex user ID to remove

        Returns:
            Tuple of (success, message)
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return False, "Server not found or token not configured"

        try:
            loop = asyncio.get_event_loop()
            plex, error = await loop.run_in_executor(
                None, self._get_plex_connection, server.server_url, server.plex_token
            )

            if error:
                return False, error

            account = plex.myPlexAccount()

            # Find and remove the user
            users = account.users()
            user_to_remove = None
            for user in users:
                if str(user.id) == plex_user_id:
                    user_to_remove = user
                    break

            if not user_to_remove:
                return False, "User not found on this server"

            account.removeFriend(user_to_remove)

            # Update database
            result = await self.db.execute(
                select(PlexUser).where(
                    and_(
                        PlexUser.plex_server_id == server_id,
                        PlexUser.plex_user_id == plex_user_id,
                    )
                )
            )
            db_user = result.scalar_one_or_none()
            if db_user:
                db_user.status = PlexUserStatus.REMOVED.value
                await self.db.commit()

            return True, "User access removed successfully"
        except Exception as e:
            logger.error(f"Failed to remove user: {e}")
            return False, str(e)

    async def sync_libraries(
        self, server_id: UUID
    ) -> Tuple[List[Dict[str, Any]], Optional[str]]:
        """
        Sync library information from a Plex server.

        Args:
            server_id: The database ID of the Plex server

        Returns:
            Tuple of (list of library dicts, error_message)
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return [], "Server not found or token not configured"

        try:
            loop = asyncio.get_event_loop()
            plex, error = await loop.run_in_executor(
                None, self._get_plex_connection, server.server_url, server.plex_token
            )

            if error:
                return [], error

            sections = plex.library.sections()
            library_list = []
            now = datetime.utcnow()

            # Delete old library records
            await self.db.execute(
                delete(PlexLibrary).where(PlexLibrary.plex_server_id == server_id)
            )

            for section in sections:
                library_data = {
                    "library_key": str(section.key),
                    "title": section.title,
                    "library_type": section.type,
                    "uuid": section.uuid,
                    "item_count": section.totalSize if hasattr(section, "totalSize") else 0,
                    "last_scanned": (
                        datetime.fromisoformat(str(section.scannedAt))
                        if hasattr(section, "scannedAt") and section.scannedAt
                        else None
                    ),
                }

                # Create database record
                library = PlexLibrary(
                    plex_server_id=server_id,
                    library_key=library_data["library_key"],
                    title=library_data["title"],
                    library_type=library_data["library_type"],
                    uuid=library_data["uuid"],
                    item_count=library_data["item_count"],
                    last_scanned=library_data["last_scanned"],
                    synced_at=now,
                )
                self.db.add(library)
                library_list.append(library_data)

            # Update server libraries JSON and sync timestamp
            server.libraries = {"sections": [lib["library_key"] for lib in library_list]}
            server.last_sync_at = now
            await self.db.commit()

            return library_list, None
        except Exception as e:
            logger.error(f"Failed to sync libraries: {e}")
            return [], str(e)

    async def health_check(
        self, server_id: UUID
    ) -> Tuple[Dict[str, Any], Optional[str]]:
        """
        Perform a health check on a Plex server.

        Args:
            server_id: The database ID of the Plex server

        Returns:
            Tuple of (health status dict, error_message)
        """
        # Get server from database
        result = await self.db.execute(
            select(PlexServer).where(PlexServer.id == server_id)
        )
        server = result.scalar_one_or_none()

        if not server or not server.plex_token:
            return {}, "Server not found or token not configured"

        start_time = time.time()
        now = datetime.utcnow()

        try:
            loop = asyncio.get_event_loop()
            plex, error = await loop.run_in_executor(
                None, self._get_plex_connection, server.server_url, server.plex_token
            )

            response_time = int((time.time() - start_time) * 1000)

            if error:
                # Record offline health check
                health = PlexServerHealth(
                    plex_server_id=server_id,
                    checked_at=now,
                    is_online=False,
                    response_time_ms=response_time,
                    error_message=error,
                )
                self.db.add(health)

                # Update server status
                server.is_online = False
                server.last_health_check = now
                await self.db.commit()

                return {
                    "is_online": False,
                    "response_time_ms": response_time,
                    "error": error,
                    "checked_at": now.isoformat(),
                }, None

            # Get session count
            sessions = plex.sessions()
            session_count = len(sessions)

            # Record health check
            health = PlexServerHealth(
                plex_server_id=server_id,
                checked_at=now,
                is_online=True,
                response_time_ms=response_time,
                plex_version=plex.version,
                machine_id=plex.machineIdentifier,
                friendly_name=plex.friendlyName,
                active_sessions=session_count,
            )
            self.db.add(health)

            # Update server status
            server.is_online = True
            server.plex_version = plex.version
            server.machine_id = plex.machineIdentifier
            server.friendly_name = plex.friendlyName
            server.last_health_check = now
            await self.db.commit()

            return {
                "is_online": True,
                "response_time_ms": response_time,
                "plex_version": plex.version,
                "machine_id": plex.machineIdentifier,
                "friendly_name": plex.friendlyName,
                "active_sessions": session_count,
                "checked_at": now.isoformat(),
            }, None

        except Exception as e:
            response_time = int((time.time() - start_time) * 1000)
            logger.error(f"Health check failed: {e}")

            # Record failed health check
            health = PlexServerHealth(
                plex_server_id=server_id,
                checked_at=now,
                is_online=False,
                response_time_ms=response_time,
                error_message=str(e),
            )
            self.db.add(health)

            server.is_online = False
            server.last_health_check = now
            await self.db.commit()

            return {
                "is_online": False,
                "response_time_ms": response_time,
                "error": str(e),
                "checked_at": now.isoformat(),
            }, None

    async def get_health_history(
        self,
        server_id: UUID,
        limit: int = 24,
    ) -> List[Dict[str, Any]]:
        """
        Get health check history for a server.

        Args:
            server_id: The database ID of the Plex server
            limit: Maximum number of records to return

        Returns:
            List of health check records
        """
        result = await self.db.execute(
            select(PlexServerHealth)
            .where(PlexServerHealth.plex_server_id == server_id)
            .order_by(PlexServerHealth.checked_at.desc())
            .limit(limit)
        )
        records = result.scalars().all()

        return [
            {
                "id": str(record.id),
                "checked_at": record.checked_at.isoformat(),
                "is_online": record.is_online,
                "response_time_ms": record.response_time_ms,
                "plex_version": record.plex_version,
                "active_sessions": record.active_sessions,
                "error_message": record.error_message,
            }
            for record in records
        ]

    async def get_invitations(
        self,
        server_id: UUID,
        status: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Get invitations for a Plex server.

        Args:
            server_id: The database ID of the Plex server
            status: Optional status filter

        Returns:
            List of invitation records
        """
        query = select(PlexInvitation).where(
            PlexInvitation.plex_server_id == server_id
        )

        if status:
            query = query.where(PlexInvitation.status == status)

        query = query.order_by(PlexInvitation.created_at.desc())

        result = await self.db.execute(query)
        records = result.scalars().all()

        return [
            {
                "id": str(record.id),
                "email": record.email,
                "status": record.status,
                "shared_libraries": record.shared_libraries,
                "invited_at": record.invited_at.isoformat(),
                "accepted_at": record.accepted_at.isoformat() if record.accepted_at else None,
                "expires_at": record.expires_at.isoformat(),
                "error_message": record.error_message,
                "client_id": str(record.client_id) if record.client_id else None,
            }
            for record in records
        ]
