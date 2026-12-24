"""add the first courses that aren't about programming

Runs once, so later edits and deletes in the app are kept. The courses belong
to the verified author. A database without one, such as a new local one, is
left alone.

Revision ID: a7d2e5b9c310
Revises: e6a9c3f1b8d4
Create Date: 2026-12-24 21:30:00.000000

"""

import json
import logging
from collections.abc import Sequence
from datetime import datetime, timezone
from pathlib import Path

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a7d2e5b9c310"
down_revision: str | Sequence[str] | None = "e6a9c3f1b8d4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

logger = logging.getLogger("alembic.runtime.migration")

CONTENT = Path(__file__).parents[2] / "content"
COURSES = {
    "how-to-read-a-dog": "5b1f0c1e-6a57-4d5e-9a53-0d1f6c1a7e01",
    "why-songs-feel-that-way": "5b1f0c1e-6a57-4d5e-9a53-0d1f6c1a7e02",
    "money-that-grows": "5b1f0c1e-6a57-4d5e-9a53-0d1f6c1a7e03",
}

authors = sa.table(
    "authors",
    sa.column("user_id", sa.String),
    sa.column("verified", sa.Boolean),
    sa.column("created_at", sa.DateTime(timezone=True)),
)
courses = sa.table(
    "courses",
    sa.column("id", sa.String),
    sa.column("title", sa.String),
    sa.column("course_type", sa.String),
    sa.column("data", sa.JSON),
    sa.column("owner_user_id", sa.String),
    sa.column("tags", sa.JSON),
    sa.column("created_at", sa.DateTime(timezone=True)),
    sa.column("updated_at", sa.DateTime(timezone=True)),
)


def upgrade() -> None:
    connection = op.get_bind()
    owner = connection.scalar(
        sa.select(authors.c.user_id)
        .where(authors.c.verified)
        .order_by(authors.c.created_at)
        .limit(1)
    )
    if owner is None:
        logger.warning("No verified author, so the starter courses were not added.")
        return

    now = datetime.now(timezone.utc)
    for name, course_id in COURSES.items():
        content = json.loads((CONTENT / f"{name}.json").read_text("utf-8"))
        course = {**content["course"], "id": course_id}
        connection.execute(
            courses.insert().values(
                id=course_id,
                title=course["title"],
                course_type=course["courseType"],
                data=course,
                owner_user_id=owner,
                tags=content["tags"],
                created_at=now,
                updated_at=now,
            )
        )
    logger.info("Added %d starter courses.", len(COURSES))


def downgrade() -> None:
    op.get_bind().execute(courses.delete().where(courses.c.id.in_(COURSES.values())))
