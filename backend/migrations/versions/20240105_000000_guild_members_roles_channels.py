"""Guild Members, Roles, and Channels Sync

Revision ID: 20240105_000000
Revises: 20240104_000000
Create Date: 2024-01-05 00:00:00.000000

This migration creates tables for:
- discord_roles: Guild roles synced from Discord
- discord_members: Guild members synced from Discord
- discord_channels: Guild channels synced from Discord

And adds new columns to discord_guilds for member/role/channel sync settings.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSON
import uuid


# revision identifiers, used by Alembic.
revision = '005'
down_revision = '004'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ==========================================================================
    # Create discord_roles table
    # ==========================================================================
    op.create_table(
        'discord_roles',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),

        # Guild reference
        sa.Column('guild_id', UUID(as_uuid=True), sa.ForeignKey('discord_guilds.id', ondelete='CASCADE'), nullable=False),

        # Discord role data
        sa.Column('role_id', sa.String(50), nullable=False),
        sa.Column('role_name', sa.String(255), nullable=False),
        sa.Column('color', sa.Integer(), nullable=True),
        sa.Column('position', sa.Integer(), default=0),
        sa.Column('is_hoisted', sa.Boolean(), default=False),
        sa.Column('is_managed', sa.Boolean(), default=False),
        sa.Column('is_mentionable', sa.Boolean(), default=False),
        sa.Column('member_count', sa.Integer(), default=0),

        # SubManager flags (admin-configured)
        sa.Column('is_vip', sa.Boolean(), default=False),
        sa.Column('is_staff', sa.Boolean(), default=False),
        sa.Column('auto_create_client', sa.Boolean(), default=False),
    )

    # Indexes for discord_roles
    op.create_index('ix_discord_roles_guild_role', 'discord_roles', ['guild_id', 'role_id'], unique=True)
    op.create_index('ix_discord_roles_is_vip', 'discord_roles', ['is_vip'])

    # ==========================================================================
    # Create discord_members table
    # ==========================================================================
    op.create_table(
        'discord_members',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),

        # Guild reference
        sa.Column('guild_id', UUID(as_uuid=True), sa.ForeignKey('discord_guilds.id', ondelete='CASCADE'), nullable=False),

        # Discord member data
        sa.Column('discord_id', sa.String(50), nullable=False),
        sa.Column('username', sa.String(100), nullable=False),
        sa.Column('display_name', sa.String(100), nullable=True),
        sa.Column('discriminator', sa.String(10), nullable=True),
        sa.Column('avatar', sa.String(500), nullable=True),
        sa.Column('is_bot', sa.Boolean(), default=False),

        # Role associations (stored as JSON list of Discord role IDs)
        sa.Column('role_ids', JSON, nullable=True),

        # SubManager flags
        sa.Column('is_vip', sa.Boolean(), default=False),
        sa.Column('is_staff', sa.Boolean(), default=False),

        # Membership timestamps
        sa.Column('joined_at', sa.DateTime(), nullable=True),
        sa.Column('left_at', sa.DateTime(), nullable=True),
        sa.Column('is_in_guild', sa.Boolean(), default=True),

        # Client linkage
        sa.Column('client_id', UUID(as_uuid=True), sa.ForeignKey('clients.id', ondelete='SET NULL'), nullable=True),
    )

    # Indexes for discord_members
    op.create_index('ix_discord_members_guild_discord', 'discord_members', ['guild_id', 'discord_id'], unique=True)
    op.create_index('ix_discord_members_is_vip', 'discord_members', ['is_vip'])
    op.create_index('ix_discord_members_client', 'discord_members', ['client_id'])
    op.create_index('ix_discord_members_discord_id', 'discord_members', ['discord_id'])

    # ==========================================================================
    # Create discord_channels table
    # ==========================================================================
    op.create_table(
        'discord_channels',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),

        # Guild reference
        sa.Column('guild_id', UUID(as_uuid=True), sa.ForeignKey('discord_guilds.id', ondelete='CASCADE'), nullable=False),

        # Discord channel data
        sa.Column('channel_id', sa.String(50), nullable=False),
        sa.Column('channel_name', sa.String(255), nullable=False),
        sa.Column('channel_type', sa.String(50), nullable=False),
        sa.Column('category_id', sa.String(50), nullable=True),
        sa.Column('category_name', sa.String(255), nullable=True),
        sa.Column('position', sa.Integer(), default=0),
        sa.Column('topic', sa.Text(), nullable=True),
        sa.Column('is_nsfw', sa.Boolean(), default=False),
        sa.Column('is_ticket_channel', sa.Boolean(), default=False),
        sa.Column('is_monitored', sa.Boolean(), default=False),
    )

    # Indexes for discord_channels
    op.create_index('ix_discord_channels_guild_channel', 'discord_channels', ['guild_id', 'channel_id'], unique=True)
    op.create_index('ix_discord_channels_type', 'discord_channels', ['channel_type'])

    # ==========================================================================
    # Add new columns to discord_guilds table
    # ==========================================================================

    # Member sync settings
    op.add_column('discord_guilds', sa.Column('member_sync_enabled', sa.Boolean(), server_default=sa.text('true'), nullable=False))
    op.add_column('discord_guilds', sa.Column('channel_sync_enabled', sa.Boolean(), server_default=sa.text('true'), nullable=False))
    op.add_column('discord_guilds', sa.Column('auto_create_clients_for_vip', sa.Boolean(), server_default=sa.text('true'), nullable=False))

    # Member stats
    op.add_column('discord_guilds', sa.Column('total_members', sa.Integer(), server_default=sa.text('0'), nullable=False))
    op.add_column('discord_guilds', sa.Column('vip_members', sa.Integer(), server_default=sa.text('0'), nullable=False))

    # Sync timestamps
    op.add_column('discord_guilds', sa.Column('last_member_sync_at', sa.DateTime(), nullable=True))
    op.add_column('discord_guilds', sa.Column('last_role_sync_at', sa.DateTime(), nullable=True))
    op.add_column('discord_guilds', sa.Column('last_channel_sync_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    # Drop new columns from discord_guilds
    op.drop_column('discord_guilds', 'last_channel_sync_at')
    op.drop_column('discord_guilds', 'last_role_sync_at')
    op.drop_column('discord_guilds', 'last_member_sync_at')
    op.drop_column('discord_guilds', 'vip_members')
    op.drop_column('discord_guilds', 'total_members')
    op.drop_column('discord_guilds', 'auto_create_clients_for_vip')
    op.drop_column('discord_guilds', 'channel_sync_enabled')
    op.drop_column('discord_guilds', 'member_sync_enabled')

    # Drop discord_channels table
    op.drop_index('ix_discord_channels_type', table_name='discord_channels')
    op.drop_index('ix_discord_channels_guild_channel', table_name='discord_channels')
    op.drop_table('discord_channels')

    # Drop discord_members table
    op.drop_index('ix_discord_members_discord_id', table_name='discord_members')
    op.drop_index('ix_discord_members_client', table_name='discord_members')
    op.drop_index('ix_discord_members_is_vip', table_name='discord_members')
    op.drop_index('ix_discord_members_guild_discord', table_name='discord_members')
    op.drop_table('discord_members')

    # Drop discord_roles table
    op.drop_index('ix_discord_roles_is_vip', table_name='discord_roles')
    op.drop_index('ix_discord_roles_guild_role', table_name='discord_roles')
    op.drop_table('discord_roles')
