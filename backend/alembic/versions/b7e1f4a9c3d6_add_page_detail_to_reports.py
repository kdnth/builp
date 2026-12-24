"""add page_detail to reports

Revision ID: b7e1f4a9c3d6
Revises: a4b7c9d2e5f8
Create Date: 2026-12-24 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b7e1f4a9c3d6'
down_revision: Union[str, Sequence[str], None] = 'a4b7c9d2e5f8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("reports", sa.Column("page_detail", sa.String(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("reports", "page_detail")
