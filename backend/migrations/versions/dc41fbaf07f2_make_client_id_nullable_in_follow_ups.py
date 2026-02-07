"""make_client_id_nullable_in_follow_ups

Revision ID: dc41fbaf07f2
Revises: 7dd2d4329752
Create Date: 2026-02-07 10:40:00.570656

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'dc41fbaf07f2'
down_revision: Union[str, None] = '7dd2d4329752'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column('client_follow_ups', 'client_id',
               existing_type=sa.UUID(),
               nullable=True)


def downgrade() -> None:
    op.alter_column('client_follow_ups', 'client_id',
               existing_type=sa.UUID(),
               nullable=False)
