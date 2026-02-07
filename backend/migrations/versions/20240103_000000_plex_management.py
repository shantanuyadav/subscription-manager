"""Plex management models for advanced server features.

Revision ID: 003
Revises: 002
Create Date: 2024-01-03 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '003'
down_revision = '002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add new columns to plex_servers table
    op.add_column('plex_servers', sa.Column('plex_username', sa.String(length=255), nullable=True))
    op.add_column('plex_servers', sa.Column('is_online', sa.Boolean(), nullable=True))
    op.add_column('plex_servers', sa.Column('machine_id', sa.String(length=100), nullable=True))
    op.add_column('plex_servers', sa.Column('friendly_name', sa.String(length=255), nullable=True))
    op.add_column('plex_servers', sa.Column('plex_version', sa.String(length=50), nullable=True))
    op.add_column('plex_servers', sa.Column('last_health_check', sa.DateTime(), nullable=True))
    op.add_column('plex_servers', sa.Column('last_sync_at', sa.DateTime(), nullable=True))

    # Create index for machine_id
    op.create_index(op.f('ix_plex_servers_machine_id'), 'plex_servers', ['machine_id'], unique=False)

    # Create Plex Users table
    op.create_table(
        'plex_users',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('plex_server_id', sa.Uuid(), nullable=False),
        sa.Column('plex_user_id', sa.String(length=50), nullable=False),
        sa.Column('username', sa.String(length=255), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=True),
        sa.Column('thumb', sa.String(length=500), nullable=True),
        sa.Column('is_home_user', sa.Boolean(), default=False, nullable=False),
        sa.Column('is_admin', sa.Boolean(), default=False, nullable=False),
        sa.Column('is_guest', sa.Boolean(), default=False, nullable=False),
        sa.Column('shared_libraries', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('last_seen', sa.DateTime(), nullable=True),
        sa.Column('total_plays', sa.Integer(), default=0, nullable=False),
        sa.Column('status', sa.String(length=50), default='active', nullable=False),
        sa.Column('client_id', sa.Uuid(), nullable=True),
        sa.ForeignKeyConstraint(['plex_server_id'], ['plex_servers.id'], name=op.f('fk_plex_users_plex_server_id_plex_servers'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], name=op.f('fk_plex_users_client_id_clients'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_plex_users'))
    )
    op.create_index(op.f('ix_plex_users_server'), 'plex_users', ['plex_server_id'], unique=False)
    op.create_index(op.f('ix_plex_users_plex_id'), 'plex_users', ['plex_user_id'], unique=False)
    op.create_index(op.f('ix_plex_users_username'), 'plex_users', ['username'], unique=False)
    op.create_index(op.f('ix_plex_users_status'), 'plex_users', ['status'], unique=False)
    op.create_index(op.f('ix_plex_users_client'), 'plex_users', ['client_id'], unique=False)

    # Create Plex Sessions table
    op.create_table(
        'plex_sessions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('plex_server_id', sa.Uuid(), nullable=False),
        sa.Column('session_key', sa.String(length=50), nullable=False),
        sa.Column('plex_user_id', sa.String(length=50), nullable=False),
        sa.Column('username', sa.String(length=255), nullable=False),
        sa.Column('user_thumb', sa.String(length=500), nullable=True),
        sa.Column('media_title', sa.String(length=500), nullable=False),
        sa.Column('media_type', sa.String(length=50), nullable=False),
        sa.Column('grandparent_title', sa.String(length=500), nullable=True),
        sa.Column('parent_title', sa.String(length=500), nullable=True),
        sa.Column('media_thumb', sa.String(length=500), nullable=True),
        sa.Column('year', sa.Integer(), nullable=True),
        sa.Column('duration_ms', sa.Integer(), default=0, nullable=False),
        sa.Column('view_offset_ms', sa.Integer(), default=0, nullable=False),
        sa.Column('player_state', sa.String(length=50), default='playing', nullable=False),
        sa.Column('player_device', sa.String(length=255), nullable=False),
        sa.Column('player_platform', sa.String(length=100), nullable=False),
        sa.Column('player_product', sa.String(length=255), nullable=False),
        sa.Column('player_address', sa.String(length=100), nullable=True),
        sa.Column('transcode_decision', sa.String(length=50), default='direct play', nullable=False),
        sa.Column('video_decision', sa.String(length=50), nullable=True),
        sa.Column('audio_decision', sa.String(length=50), nullable=True),
        sa.Column('transcode_hw_encoding', sa.Boolean(), default=False, nullable=False),
        sa.Column('bandwidth_kbps', sa.Integer(), nullable=True),
        sa.Column('started_at', sa.DateTime(), nullable=False),
        sa.Column('last_updated', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['plex_server_id'], ['plex_servers.id'], name=op.f('fk_plex_sessions_plex_server_id_plex_servers'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_plex_sessions'))
    )
    op.create_index(op.f('ix_plex_sessions_server'), 'plex_sessions', ['plex_server_id'], unique=False)
    op.create_index(op.f('ix_plex_sessions_user'), 'plex_sessions', ['plex_user_id'], unique=False)
    op.create_index(op.f('ix_plex_sessions_key'), 'plex_sessions', ['session_key'], unique=False)
    op.create_index(op.f('ix_plex_sessions_state'), 'plex_sessions', ['player_state'], unique=False)

    # Create Plex Libraries table
    op.create_table(
        'plex_libraries',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('plex_server_id', sa.Uuid(), nullable=False),
        sa.Column('library_key', sa.String(length=50), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('library_type', sa.String(length=50), nullable=False),
        sa.Column('uuid', sa.String(length=100), nullable=False),
        sa.Column('item_count', sa.Integer(), default=0, nullable=False),
        sa.Column('last_scanned', sa.DateTime(), nullable=True),
        sa.Column('synced_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['plex_server_id'], ['plex_servers.id'], name=op.f('fk_plex_libraries_plex_server_id_plex_servers'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_plex_libraries'))
    )
    op.create_index(op.f('ix_plex_libraries_server'), 'plex_libraries', ['plex_server_id'], unique=False)
    op.create_index(op.f('ix_plex_libraries_key'), 'plex_libraries', ['library_key'], unique=False)
    op.create_index(op.f('ix_plex_libraries_type'), 'plex_libraries', ['library_type'], unique=False)

    # Create Plex Server Health table
    op.create_table(
        'plex_server_health',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('plex_server_id', sa.Uuid(), nullable=False),
        sa.Column('checked_at', sa.DateTime(), nullable=False),
        sa.Column('is_online', sa.Boolean(), nullable=False),
        sa.Column('response_time_ms', sa.Integer(), nullable=True),
        sa.Column('plex_version', sa.String(length=50), nullable=True),
        sa.Column('machine_id', sa.String(length=100), nullable=True),
        sa.Column('friendly_name', sa.String(length=255), nullable=True),
        sa.Column('active_sessions', sa.Integer(), default=0, nullable=False),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['plex_server_id'], ['plex_servers.id'], name=op.f('fk_plex_server_health_plex_server_id_plex_servers'), ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_plex_server_health'))
    )
    op.create_index(op.f('ix_plex_health_server'), 'plex_server_health', ['plex_server_id'], unique=False)
    op.create_index(op.f('ix_plex_health_time'), 'plex_server_health', ['checked_at'], unique=False)
    op.create_index(op.f('ix_plex_health_online'), 'plex_server_health', ['is_online'], unique=False)

    # Create Plex Invitations table
    op.create_table(
        'plex_invitations',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('plex_server_id', sa.Uuid(), nullable=False),
        sa.Column('client_id', sa.Uuid(), nullable=True),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('shared_libraries', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('status', sa.String(length=50), default='pending', nullable=False),
        sa.Column('invited_at', sa.DateTime(), nullable=False),
        sa.Column('accepted_at', sa.DateTime(), nullable=True),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.Column('error_message', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['plex_server_id'], ['plex_servers.id'], name=op.f('fk_plex_invitations_plex_server_id_plex_servers'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], name=op.f('fk_plex_invitations_client_id_clients'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_plex_invitations'))
    )
    op.create_index(op.f('ix_plex_invitations_server'), 'plex_invitations', ['plex_server_id'], unique=False)
    op.create_index(op.f('ix_plex_invitations_email'), 'plex_invitations', ['email'], unique=False)
    op.create_index(op.f('ix_plex_invitations_status'), 'plex_invitations', ['status'], unique=False)
    op.create_index(op.f('ix_plex_invitations_client'), 'plex_invitations', ['client_id'], unique=False)


def downgrade() -> None:
    # Drop Plex Invitations
    op.drop_index(op.f('ix_plex_invitations_client'), table_name='plex_invitations')
    op.drop_index(op.f('ix_plex_invitations_status'), table_name='plex_invitations')
    op.drop_index(op.f('ix_plex_invitations_email'), table_name='plex_invitations')
    op.drop_index(op.f('ix_plex_invitations_server'), table_name='plex_invitations')
    op.drop_table('plex_invitations')

    # Drop Plex Server Health
    op.drop_index(op.f('ix_plex_health_online'), table_name='plex_server_health')
    op.drop_index(op.f('ix_plex_health_time'), table_name='plex_server_health')
    op.drop_index(op.f('ix_plex_health_server'), table_name='plex_server_health')
    op.drop_table('plex_server_health')

    # Drop Plex Libraries
    op.drop_index(op.f('ix_plex_libraries_type'), table_name='plex_libraries')
    op.drop_index(op.f('ix_plex_libraries_key'), table_name='plex_libraries')
    op.drop_index(op.f('ix_plex_libraries_server'), table_name='plex_libraries')
    op.drop_table('plex_libraries')

    # Drop Plex Sessions
    op.drop_index(op.f('ix_plex_sessions_state'), table_name='plex_sessions')
    op.drop_index(op.f('ix_plex_sessions_key'), table_name='plex_sessions')
    op.drop_index(op.f('ix_plex_sessions_user'), table_name='plex_sessions')
    op.drop_index(op.f('ix_plex_sessions_server'), table_name='plex_sessions')
    op.drop_table('plex_sessions')

    # Drop Plex Users
    op.drop_index(op.f('ix_plex_users_client'), table_name='plex_users')
    op.drop_index(op.f('ix_plex_users_status'), table_name='plex_users')
    op.drop_index(op.f('ix_plex_users_username'), table_name='plex_users')
    op.drop_index(op.f('ix_plex_users_plex_id'), table_name='plex_users')
    op.drop_index(op.f('ix_plex_users_server'), table_name='plex_users')
    op.drop_table('plex_users')

    # Remove added columns from plex_servers
    op.drop_index(op.f('ix_plex_servers_machine_id'), table_name='plex_servers')
    op.drop_column('plex_servers', 'last_sync_at')
    op.drop_column('plex_servers', 'last_health_check')
    op.drop_column('plex_servers', 'plex_version')
    op.drop_column('plex_servers', 'friendly_name')
    op.drop_column('plex_servers', 'machine_id')
    op.drop_column('plex_servers', 'is_online')
    op.drop_column('plex_servers', 'plex_username')
