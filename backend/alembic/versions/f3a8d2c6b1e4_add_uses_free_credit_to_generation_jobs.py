"""add uses_free_credit to generation jobs

Revision ID: f3a8d2c6b1e4
Revises: e1c7b4d9a206
Create Date: 2026-12-22 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f3a8d2c6b1e4'
down_revision: Union[str, Sequence[str], None] = 'e1c7b4d9a206'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Which stored jobs ran on the user's own key was never recorded, so they
    # all count as free. That only matters for 24 hours.
    op.add_column(
        "generation_jobs",
        sa.Column(
            "uses_free_credit", sa.Boolean(), nullable=False, server_default=sa.true()
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("generation_jobs", "uses_free_credit")
