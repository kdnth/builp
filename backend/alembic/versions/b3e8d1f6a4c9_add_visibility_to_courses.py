"""add visibility to courses

Courses that already exist stay public. New ones are private until their
author says otherwise.

Revision ID: b3e8d1f6a4c9
Revises: c3f8a1d6e274
Create Date: 2026-12-27 17:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b3e8d1f6a4c9"
down_revision: str | Sequence[str] | None = "c3f8a1d6e274"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The first default fills in the rows that are already there. The second
    # is for every row after them.
    op.add_column(
        "courses",
        sa.Column("visibility", sa.String(), nullable=False, server_default="public"),
    )
    with op.batch_alter_table("courses") as batch:
        batch.alter_column("visibility", server_default="private")


def downgrade() -> None:
    op.drop_column("courses", "visibility")
