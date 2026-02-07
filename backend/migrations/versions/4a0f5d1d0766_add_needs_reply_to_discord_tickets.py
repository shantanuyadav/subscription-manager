"""add needs_reply to discord_tickets

Revision ID: 4a0f5d1d0766
Revises: 005
Create Date: 2026-02-07 09:20:17.275626

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4a0f5d1d0766'
down_revision: Union[str, None] = '005'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('discord_tickets', sa.Column('needs_reply', sa.Boolean(), server_default='false', nullable=False))


def downgrade() -> None:
    op.drop_column('discord_tickets', 'needs_reply')
