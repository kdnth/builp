"""add error_detail to reports

Revision ID: c9d3e6b2f7a1
Revises: b7e1f4a9c3d6
Create Date: 2026-12-24 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c9d3e6b2f7a1'
down_revision: Union[str, Sequence[str], None] = 'b7e1f4a9c3d6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("reports", sa.Column("error_detail", sa.String(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("reports", "error_detail")
