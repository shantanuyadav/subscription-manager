"""Subscription management models.

Revision ID: 002
Revises: 001
Create Date: 2024-01-02 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '002'
down_revision = '001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create IPTV Servers table
    op.create_table(
        'iptv_servers',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('host', sa.String(length=255), nullable=False),
        sa.Column('port', sa.Integer(), nullable=False, default=80),
        sa.Column('username', sa.String(length=255), nullable=True),
        sa.Column('password', sa.String(length=255), nullable=True),
        sa.Column('max_connections', sa.Integer(), nullable=False, default=1),
        sa.Column('current_connections', sa.Integer(), nullable=False, default=0),
        sa.Column('is_active', sa.Boolean(), nullable=False, default=True),
        sa.Column('monthly_price', sa.Numeric(precision=10, scale=2), nullable=False, default=0),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_iptv_servers'))
    )
    op.create_index(op.f('ix_iptv_servers_name'), 'iptv_servers', ['name'], unique=False)
    op.create_index(op.f('ix_iptv_servers_active'), 'iptv_servers', ['is_active'], unique=False)

    # Create Plex Servers table
    op.create_table(
        'plex_servers',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('server_url', sa.String(length=500), nullable=False),
        sa.Column('plex_token', sa.String(length=255), nullable=True),
        sa.Column('max_users', sa.Integer(), nullable=False, default=10),
        sa.Column('current_users', sa.Integer(), nullable=False, default=0),
        sa.Column('is_active', sa.Boolean(), nullable=False, default=True),
        sa.Column('monthly_price', sa.Numeric(precision=10, scale=2), nullable=False, default=0),
        sa.Column('libraries', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_plex_servers'))
    )
    op.create_index(op.f('ix_plex_servers_name'), 'plex_servers', ['name'], unique=False)
    op.create_index(op.f('ix_plex_servers_active'), 'plex_servers', ['is_active'], unique=False)

    # Create Clients table
    op.create_table(
        'clients',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('discord_id', sa.String(length=50), nullable=True),
        sa.Column('discord_username', sa.String(length=100), nullable=True),
        sa.Column('discord_discriminator', sa.String(length=10), nullable=True),
        sa.Column('discord_avatar', sa.String(length=255), nullable=True),
        sa.Column('email', sa.String(length=255), nullable=True),
        sa.Column('phone', sa.String(length=50), nullable=True),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('status', sa.String(length=50), nullable=False, default='active'),
        sa.Column('tags', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('total_spent', sa.Numeric(precision=10, scale=2), nullable=False, default=0),
        sa.Column('subscription_count', sa.Integer(), nullable=False, default=0),
        sa.Column('user_id', sa.Uuid(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_clients_user_id_users'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_clients')),
        sa.UniqueConstraint('discord_id', name=op.f('uq_clients_discord_id'))
    )
    op.create_index(op.f('ix_clients_discord_id'), 'clients', ['discord_id'], unique=False)
    op.create_index(op.f('ix_clients_email'), 'clients', ['email'], unique=False)
    op.create_index(op.f('ix_clients_status'), 'clients', ['status'], unique=False)

    # Create Subscriptions table
    op.create_table(
        'subscriptions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('service_type', sa.Enum('iptv', 'plex', name='servicetype'), nullable=False),
        sa.Column('iptv_server_id', sa.Uuid(), nullable=True),
        sa.Column('plex_server_id', sa.Uuid(), nullable=True),
        sa.Column('status', sa.Enum('active', 'expired', 'cancelled', 'pending', 'trial', name='subscriptionstatus'), nullable=False, default='pending'),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=False),
        sa.Column('auto_renew', sa.Boolean(), nullable=False, default=False),
        sa.Column('username', sa.String(length=255), nullable=True),
        sa.Column('password', sa.String(length=255), nullable=True),
        sa.Column('plex_email', sa.String(length=255), nullable=True),
        sa.Column('price', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('duration_months', sa.Integer(), nullable=False, default=1),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], name=op.f('fk_subscriptions_client_id_clients'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['iptv_server_id'], ['iptv_servers.id'], name=op.f('fk_subscriptions_iptv_server_id_iptv_servers'), ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['plex_server_id'], ['plex_servers.id'], name=op.f('fk_subscriptions_plex_server_id_plex_servers'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_subscriptions'))
    )
    op.create_index(op.f('ix_subscriptions_client'), 'subscriptions', ['client_id'], unique=False)
    op.create_index(op.f('ix_subscriptions_status'), 'subscriptions', ['status'], unique=False)
    op.create_index(op.f('ix_subscriptions_type'), 'subscriptions', ['service_type'], unique=False)
    op.create_index(op.f('ix_subscriptions_end_date'), 'subscriptions', ['end_date'], unique=False)
    op.create_index(op.f('ix_subscriptions_expiring'), 'subscriptions', ['status', 'end_date'], unique=False)

    # Create Payments table
    op.create_table(
        'payments',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('subscription_id', sa.Uuid(), nullable=True),
        sa.Column('amount', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('payment_method', sa.Enum('cash', 'paypal', 'credit_card', 'crypto', 'bank_transfer', 'venmo', 'cashapp', 'zelle', 'other', name='paymentmethod'), nullable=False),
        sa.Column('status', sa.Enum('pending', 'completed', 'failed', 'refunded', 'partial', name='paymentstatus'), nullable=False, default='pending'),
        sa.Column('payment_date', sa.Date(), nullable=False),
        sa.Column('transaction_id', sa.String(length=255), nullable=True),
        sa.Column('reference_note', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], name=op.f('fk_payments_client_id_clients'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['subscription_id'], ['subscriptions.id'], name=op.f('fk_payments_subscription_id_subscriptions'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_payments'))
    )
    op.create_index(op.f('ix_payments_client'), 'payments', ['client_id'], unique=False)
    op.create_index(op.f('ix_payments_status'), 'payments', ['status'], unique=False)
    op.create_index(op.f('ix_payments_method'), 'payments', ['payment_method'], unique=False)
    op.create_index(op.f('ix_payments_date'), 'payments', ['payment_date'], unique=False)

    # Create Discord Tickets table
    op.create_table(
        'discord_tickets',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('discord_ticket_id', sa.String(length=50), nullable=False),
        sa.Column('discord_channel_id', sa.String(length=50), nullable=True),
        sa.Column('discord_guild_id', sa.String(length=50), nullable=True),
        sa.Column('client_id', sa.Uuid(), nullable=True),
        sa.Column('subject', sa.String(length=500), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(length=100), nullable=False, default='general'),
        sa.Column('status', sa.Enum('open', 'in_progress', 'waiting', 'resolved', 'closed', name='ticketstatus'), nullable=False, default='open'),
        sa.Column('priority', sa.Enum('low', 'medium', 'high', 'urgent', name='ticketpriority'), nullable=False, default='medium'),
        sa.Column('opened_at', sa.DateTime(), nullable=False),
        sa.Column('closed_at', sa.DateTime(), nullable=True),
        sa.Column('last_activity', sa.DateTime(), nullable=False),
        sa.Column('assigned_to', sa.String(length=100), nullable=True),
        sa.Column('is_sales_opportunity', sa.Boolean(), nullable=False, default=False),
        sa.Column('converted_to_sale', sa.Boolean(), nullable=False, default=False),
        sa.Column('ticket_metadata', postgresql.JSON(astext_type=sa.Text()), nullable=True),
        sa.Column('messages_count', sa.Integer(), nullable=False, default=0),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], name=op.f('fk_discord_tickets_client_id_clients'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_discord_tickets')),
        sa.UniqueConstraint('discord_ticket_id', name=op.f('uq_discord_tickets_discord_ticket_id'))
    )
    op.create_index(op.f('ix_discord_tickets_discord_id'), 'discord_tickets', ['discord_ticket_id'], unique=False)
    op.create_index(op.f('ix_discord_tickets_status'), 'discord_tickets', ['status'], unique=False)
    op.create_index(op.f('ix_discord_tickets_priority'), 'discord_tickets', ['priority'], unique=False)
    op.create_index(op.f('ix_discord_tickets_client'), 'discord_tickets', ['client_id'], unique=False)
    op.create_index(op.f('ix_discord_tickets_category'), 'discord_tickets', ['category'], unique=False)

    # Create Follow-ups table
    op.create_table(
        'client_follow_ups',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('client_id', sa.Uuid(), nullable=False),
        sa.Column('reason', sa.String(length=500), nullable=False),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('status', sa.Enum('pending', 'contacted', 'responded', 'converted', 'not_interested', 'no_response', name='followupstatus'), nullable=False, default='pending'),
        sa.Column('due_date', sa.Date(), nullable=False),
        sa.Column('completed_at', sa.DateTime(), nullable=True),
        sa.Column('ticket_id', sa.Uuid(), nullable=True),
        sa.ForeignKeyConstraint(['client_id'], ['clients.id'], name=op.f('fk_client_follow_ups_client_id_clients'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['ticket_id'], ['discord_tickets.id'], name=op.f('fk_client_follow_ups_ticket_id_discord_tickets'), ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_client_follow_ups'))
    )
    op.create_index(op.f('ix_follow_ups_client'), 'client_follow_ups', ['client_id'], unique=False)
    op.create_index(op.f('ix_follow_ups_status'), 'client_follow_ups', ['status'], unique=False)
    op.create_index(op.f('ix_follow_ups_due_date'), 'client_follow_ups', ['due_date'], unique=False)
    op.create_index(op.f('ix_follow_ups_pending'), 'client_follow_ups', ['status', 'due_date'], unique=False)

    # Create Daily Stats table
    op.create_table(
        'daily_stats',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('stat_date', sa.Date(), nullable=False),
        sa.Column('new_subscriptions', sa.Integer(), nullable=False, default=0),
        sa.Column('renewed_subscriptions', sa.Integer(), nullable=False, default=0),
        sa.Column('expired_subscriptions', sa.Integer(), nullable=False, default=0),
        sa.Column('cancelled_subscriptions', sa.Integer(), nullable=False, default=0),
        sa.Column('revenue', sa.Numeric(precision=10, scale=2), nullable=False, default=0),
        sa.Column('iptv_revenue', sa.Numeric(precision=10, scale=2), nullable=False, default=0),
        sa.Column('plex_revenue', sa.Numeric(precision=10, scale=2), nullable=False, default=0),
        sa.Column('tickets_opened', sa.Integer(), nullable=False, default=0),
        sa.Column('tickets_closed', sa.Integer(), nullable=False, default=0),
        sa.Column('sales_from_tickets', sa.Integer(), nullable=False, default=0),
        sa.Column('new_clients', sa.Integer(), nullable=False, default=0),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_daily_stats')),
        sa.UniqueConstraint('stat_date', name=op.f('uq_daily_stats_stat_date'))
    )
    op.create_index(op.f('ix_daily_stats_date'), 'daily_stats', ['stat_date'], unique=True)


def downgrade() -> None:
    op.drop_index(op.f('ix_daily_stats_date'), table_name='daily_stats')
    op.drop_table('daily_stats')

    op.drop_index(op.f('ix_follow_ups_pending'), table_name='client_follow_ups')
    op.drop_index(op.f('ix_follow_ups_due_date'), table_name='client_follow_ups')
    op.drop_index(op.f('ix_follow_ups_status'), table_name='client_follow_ups')
    op.drop_index(op.f('ix_follow_ups_client'), table_name='client_follow_ups')
    op.drop_table('client_follow_ups')

    op.drop_index(op.f('ix_discord_tickets_category'), table_name='discord_tickets')
    op.drop_index(op.f('ix_discord_tickets_client'), table_name='discord_tickets')
    op.drop_index(op.f('ix_discord_tickets_priority'), table_name='discord_tickets')
    op.drop_index(op.f('ix_discord_tickets_status'), table_name='discord_tickets')
    op.drop_index(op.f('ix_discord_tickets_discord_id'), table_name='discord_tickets')
    op.drop_table('discord_tickets')

    op.drop_index(op.f('ix_payments_date'), table_name='payments')
    op.drop_index(op.f('ix_payments_method'), table_name='payments')
    op.drop_index(op.f('ix_payments_status'), table_name='payments')
    op.drop_index(op.f('ix_payments_client'), table_name='payments')
    op.drop_table('payments')

    op.drop_index(op.f('ix_subscriptions_expiring'), table_name='subscriptions')
    op.drop_index(op.f('ix_subscriptions_end_date'), table_name='subscriptions')
    op.drop_index(op.f('ix_subscriptions_type'), table_name='subscriptions')
    op.drop_index(op.f('ix_subscriptions_status'), table_name='subscriptions')
    op.drop_index(op.f('ix_subscriptions_client'), table_name='subscriptions')
    op.drop_table('subscriptions')

    op.drop_index(op.f('ix_clients_status'), table_name='clients')
    op.drop_index(op.f('ix_clients_email'), table_name='clients')
    op.drop_index(op.f('ix_clients_discord_id'), table_name='clients')
    op.drop_table('clients')

    op.drop_index(op.f('ix_plex_servers_active'), table_name='plex_servers')
    op.drop_index(op.f('ix_plex_servers_name'), table_name='plex_servers')
    op.drop_table('plex_servers')

    op.drop_index(op.f('ix_iptv_servers_active'), table_name='iptv_servers')
    op.drop_index(op.f('ix_iptv_servers_name'), table_name='iptv_servers')
    op.drop_table('iptv_servers')

    # Drop enums
    op.execute('DROP TYPE IF EXISTS followupstatus')
    op.execute('DROP TYPE IF EXISTS ticketpriority')
    op.execute('DROP TYPE IF EXISTS ticketstatus')
    op.execute('DROP TYPE IF EXISTS paymentstatus')
    op.execute('DROP TYPE IF EXISTS paymentmethod')
    op.execute('DROP TYPE IF EXISTS subscriptionstatus')
    op.execute('DROP TYPE IF EXISTS servicetype')
