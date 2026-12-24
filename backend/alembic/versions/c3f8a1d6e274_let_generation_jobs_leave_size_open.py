"""let generation jobs leave their size open

Null means the author asked us to decide.

Revision ID: c3f8a1d6e274
Revises: a7d2e5b9c310
Create Date: 2026-12-24 23:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c3f8a1d6e274"
down_revision: str | Sequence[str] | None = "a7d2e5b9c310"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

COLUMNS = ("num_units", "lessons_per_unit")


def upgrade() -> None:
    for column in COLUMNS:
        op.alter_column(
            "generation_jobs", column, existing_type=sa.Integer(), nullable=True
        )


def downgrade() -> None:
    for column in COLUMNS:
        op.execute(f"UPDATE generation_jobs SET {column} = 3 WHERE {column} IS NULL")
        op.alter_column(
            "generation_jobs", column, existing_type=sa.Integer(), nullable=False
        )
