"""add_ticket_notes_table

Revision ID: 7dd2d4329752
Revises: 4a0f5d1d0766
Create Date: 2026-02-07 10:24:25.794191

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7dd2d4329752'
down_revision: Union[str, None] = '4a0f5d1d0766'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('ticket_notes',
    sa.Column('ticket_id', sa.Uuid(), nullable=False),
    sa.Column('author_name', sa.String(length=100), nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('is_pinned', sa.Boolean(), nullable=False),
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['ticket_id'], ['discord_tickets.id'], name=op.f('fk_ticket_notes_ticket_id_discord_tickets'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_ticket_notes'))
    )


def downgrade() -> None:
    op.drop_table('ticket_notes')
