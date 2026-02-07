"""Discord Integration - Messages, Guilds, Bot Settings

Revision ID: 20240104_000000
Revises: 20240103_000000
Create Date: 2024-01-04 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSON, TSVECTOR
import uuid


# revision identifiers, used by Alembic.
revision = '004'
down_revision = '003'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create discord_guilds table
    op.create_table(
        'discord_guilds',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),

        # Discord IDs
        sa.Column('guild_id', sa.String(50), unique=True, nullable=False),
        sa.Column('guild_name', sa.String(255), nullable=False),
        sa.Column('guild_icon', sa.String(500), nullable=True),

        # Bot settings
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('bot_joined_at', sa.DateTime(), nullable=True),

        # Ticket detection settings
        sa.Column('ticket_category_ids', JSON, nullable=True),
        sa.Column('ticket_channel_prefix', sa.String(50), default='ticket-'),

        # Staff roles
        sa.Column('staff_role_ids', JSON, nullable=True),

        # Sync settings
        sa.Column('auto_sync_enabled', sa.Boolean(), default=True),
        sa.Column('sync_on_close', sa.Boolean(), default=True),
        sa.Column('last_sync_at', sa.DateTime(), nullable=True),

        # AI settings
        sa.Column('gemini_api_key', sa.String(255), nullable=True),
        sa.Column('auto_summarize', sa.Boolean(), default=True),

        # Stats
        sa.Column('total_tickets_synced', sa.Integer(), default=0),
        sa.Column('total_messages_synced', sa.Integer(), default=0),
    )
    op.create_index('ix_discord_guilds_guild_id', 'discord_guilds', ['guild_id'], unique=True)

    # Create ticket_messages table
    op.create_table(
        'ticket_messages',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),

        # Links
        sa.Column('ticket_id', UUID(as_uuid=True), sa.ForeignKey('discord_tickets.id', ondelete='CASCADE'), nullable=False),
        sa.Column('guild_id', UUID(as_uuid=True), sa.ForeignKey('discord_guilds.id', ondelete='SET NULL'), nullable=True),

        # Discord IDs
        sa.Column('discord_message_id', sa.String(50), unique=True, nullable=False),
        sa.Column('discord_channel_id', sa.String(50), nullable=False),

        # Author info
        sa.Column('author_discord_id', sa.String(50), nullable=False),
        sa.Column('author_username', sa.String(100), nullable=False),
        sa.Column('author_display_name', sa.String(100), nullable=True),
        sa.Column('author_avatar', sa.String(500), nullable=True),
        sa.Column('is_staff', sa.Boolean(), default=False),
        sa.Column('is_bot', sa.Boolean(), default=False),

        # Message content
        sa.Column('content', sa.Text(), nullable=False, default=''),

        # Rich content
        sa.Column('attachments', JSON, nullable=True),
        sa.Column('embeds', JSON, nullable=True),
        sa.Column('reactions', JSON, nullable=True),
        sa.Column('mentions', JSON, nullable=True),

        # Message type and flags
        sa.Column('message_type', sa.String(50), default='default'),
        sa.Column('reply_to_message_id', sa.String(50), nullable=True),
        sa.Column('is_pinned', sa.Boolean(), default=False),
        sa.Column('is_deleted', sa.Boolean(), default=False),

        # Timestamps
        sa.Column('sent_at', sa.DateTime(), nullable=False),
        sa.Column('edited_at', sa.DateTime(), nullable=True),

        # Full-text search
        sa.Column('search_vector', TSVECTOR, nullable=True),
    )

    # Create indexes for ticket_messages
    op.create_index('ix_ticket_messages_ticket_id', 'ticket_messages', ['ticket_id'])
    op.create_index('ix_ticket_messages_discord_message_id', 'ticket_messages', ['discord_message_id'], unique=True)
    op.create_index('ix_ticket_messages_author_discord_id', 'ticket_messages', ['author_discord_id'])
    op.create_index('ix_ticket_messages_sent_at', 'ticket_messages', ['sent_at'])
    op.create_index('ix_ticket_messages_is_staff', 'ticket_messages', ['is_staff'])
    op.create_index('ix_ticket_messages_search', 'ticket_messages', ['search_vector'], postgresql_using='gin')

    # Create discord_bot_settings table (singleton)
    op.create_table(
        'discord_bot_settings',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),

        # Bot token
        sa.Column('bot_token', sa.String(255), nullable=True),

        # Status
        sa.Column('is_enabled', sa.Boolean(), default=False),
        sa.Column('last_connected_at', sa.DateTime(), nullable=True),
        sa.Column('connection_status', sa.String(50), default='disconnected'),

        # Global settings
        sa.Column('default_gemini_api_key', sa.String(255), nullable=True),
        sa.Column('global_auto_sync', sa.Boolean(), default=True),

        # Rate limiting
        sa.Column('sync_cooldown_seconds', sa.Integer(), default=60),
        sa.Column('max_messages_per_sync', sa.Integer(), default=1000),

        # Logging
        sa.Column('log_level', sa.String(20), default='INFO'),
    )

    # Add new columns to discord_tickets table
    op.add_column('discord_tickets', sa.Column('ai_summary', sa.Text(), nullable=True))
    op.add_column('discord_tickets', sa.Column('summary_generated_at', sa.DateTime(), nullable=True))
    op.add_column('discord_tickets', sa.Column('creator_discord_id', sa.String(50), nullable=True))
    op.add_column('discord_tickets', sa.Column('creator_username', sa.String(100), nullable=True))
    op.add_column('discord_tickets', sa.Column('creator_avatar', sa.String(500), nullable=True))

    # Create function for updating search vector
    op.execute("""
        CREATE OR REPLACE FUNCTION ticket_messages_search_update() RETURNS trigger AS $$
        BEGIN
            NEW.search_vector := to_tsvector('english', COALESCE(NEW.content, '') || ' ' || COALESCE(NEW.author_username, ''));
            RETURN NEW;
        END
        $$ LANGUAGE plpgsql;
    """)

    # Create trigger for automatic search vector updates
    op.execute("""
        CREATE TRIGGER ticket_messages_search_trigger
        BEFORE INSERT OR UPDATE ON ticket_messages
        FOR EACH ROW EXECUTE FUNCTION ticket_messages_search_update();
    """)


def downgrade() -> None:
    # Drop trigger and function
    op.execute("DROP TRIGGER IF EXISTS ticket_messages_search_trigger ON ticket_messages;")
    op.execute("DROP FUNCTION IF EXISTS ticket_messages_search_update();")

    # Drop columns from discord_tickets
    op.drop_column('discord_tickets', 'creator_avatar')
    op.drop_column('discord_tickets', 'creator_username')
    op.drop_column('discord_tickets', 'creator_discord_id')
    op.drop_column('discord_tickets', 'summary_generated_at')
    op.drop_column('discord_tickets', 'ai_summary')

    # Drop tables
    op.drop_table('discord_bot_settings')
    op.drop_table('ticket_messages')
    op.drop_table('discord_guilds')
