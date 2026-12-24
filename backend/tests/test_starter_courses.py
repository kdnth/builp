"""The courses in content/, which a migration adds for the verified author."""

import json
from pathlib import Path

import pytest

from app.schemas.course import Course, course_problems, ensure_unique_ids

FILES = sorted((Path(__file__).parents[1] / "content").glob("*.json"))


@pytest.mark.parametrize("path", FILES, ids=lambda path: path.stem)
def test_a_starter_course_is_one_the_app_would_accept(client, path):
    content = json.loads(path.read_text("utf-8"))
    course = Course.model_validate(content["course"])

    assert course_problems(course) == []
    before = course.model_dump()
    assert ensure_unique_ids(course).model_dump() == before

    created = client.post("/api/courses", json=content["course"])
    assert created.status_code == 201
    tagged = client.patch(
        f"/api/courses/{created.json()['id']}/tags", json={"tags": content["tags"]}
    )
    assert tagged.status_code == 200
