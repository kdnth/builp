"""add a lock to course visibility, and the course a report is about

Revision ID: f5a2c8e4d7b1
Revises: b3e8d1f6a4c9
Create Date: 2026-12-27 19:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f5a2c8e4d7b1"
down_revision: str | Sequence[str] | None = "b3e8d1f6a4c9"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "courses",
        sa.Column(
            "visibility_locked",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column("reports", sa.Column("course_id", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("reports", "course_id")
    op.drop_column("courses", "visibility_locked")
