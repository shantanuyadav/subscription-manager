"""add_member_id_to_discord_tickets

Revision ID: 75dd11531f90
Revises: dc41fbaf07f2
Create Date: 2026-02-07 11:05:27.584119

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '75dd11531f90'
down_revision: Union[str, None] = 'dc41fbaf07f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('discord_tickets', sa.Column('member_id', sa.Uuid(), nullable=True))
    op.create_index('ix_discord_tickets_member', 'discord_tickets', ['member_id'], unique=False)
    op.create_foreign_key(
        op.f('fk_discord_tickets_member_id_discord_members'),
        'discord_tickets', 'discord_members',
        ['member_id'], ['id'],
        ondelete='SET NULL'
    )


def downgrade() -> None:
    op.drop_constraint(op.f('fk_discord_tickets_member_id_discord_members'), 'discord_tickets', type_='foreignkey')
    op.drop_index('ix_discord_tickets_member', table_name='discord_tickets')
    op.drop_column('discord_tickets', 'member_id')
