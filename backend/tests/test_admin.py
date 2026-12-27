from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser, get_current_user, get_current_user_optional
from app.config import Settings, get_settings
from app.main import app
from app.models import (
    Author,
    Course,
    GenerationJob,
    GenerationStageMetric,
    LessonProgress,
    Report,
    SavedCourse,
)

KEY = "a-long-random-reports-key"
PAGES = ("overview", "activity", "courses")


def sign_in(**fields) -> None:
    user = AuthenticatedUser(id="admin", **fields)
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_current_user_optional] = lambda: user


@pytest.fixture(autouse=True)
def _admin(client: TestClient):
    app.dependency_overrides[get_settings] = lambda: Settings(
        admin_emails="owner@example.com", reports_key=KEY
    )
    sign_in(email="owner@example.com", email_verified=True)


def ago(**time) -> datetime:
    return datetime.now(UTC) - timedelta(**time)


def course(course_id: str, created_at: datetime, **fields) -> Course:
    fields = {"title": course_id, "data": {}, "owner_user_id": "ada", **fields}
    return Course(id=course_id, created_at=created_at, **fields)


def report(report_id: str, created_at: datetime, **fields) -> Report:
    return Report(
        id=report_id, kind="problem", message="Hi", created_at=created_at, **fields
    )


def job(job_id: str, status: str, created_at: datetime, **fields) -> GenerationJob:
    return GenerationJob(
        id=job_id,
        owner_user_id="ada",
        status=status,
        topic="Knots",
        audience="me",
        created_at=created_at,
        **fields,
    )


@pytest.mark.parametrize("page", PAGES)
def test_only_verified_admins_get_in(client: TestClient, page: str):
    assert client.get(f"/api/admin/{page}").status_code == 200
    for fields in (
        {"email": "stranger@example.com", "email_verified": True},
        {"email": "owner@example.com", "email_verified": False},
        {},
    ):
        sign_in(**fields)
        response = client.get(f"/api/admin/{page}", headers={"X-Reports-Key": KEY})
        assert response.status_code == 403


def test_activity_is_the_newest_of_both(client: TestClient, db_session):
    db_session.add_all(
        [
            report("r1", ago(hours=1)),
            course("c1", ago(hours=2)),
            report("r2", ago(days=3), status="done"),
            course("c2", ago(days=4), visibility="public"),
        ]
    )
    db_session.commit()

    def ids(limit: int):
        body = client.get(f"/api/admin/activity?limit={limit}").json()
        return (
            [item["id"] for item in body["reports"]],
            [item["id"] for item in body["courses"]],
            body["has_more"],
        )

    assert ids(3) == (["r1", "r2"], ["c1"], True)
    assert ids(4) == (["r1", "r2"], ["c1", "c2"], False)


def test_every_course_is_listed_with_who_uses_it(client: TestClient, db_session):
    db_session.add_all(
        [
            Author(user_id="ada", name="Ada"),
            course("knots", ago(days=1)),
            course("100%", ago(days=2), owner_user_id=None, visibility="public"),
        ]
    )
    db_session.commit()
    db_session.add_all(
        [
            job("j", "succeeded", ago(days=1), course_id="knots"),
            *[SavedCourse(user_id=u, course_id="knots") for u in "xyz"],
            *[
                LessonProgress(user_id=u, course_id="knots", lesson_id=lesson)
                for u, lesson in ("x1", "x2", "y1")
            ],
        ]
    )
    db_session.commit()

    body = client.get("/api/admin/courses").json()
    assert body["total"] == 2
    knots, other = body["items"]
    assert knots["author"]["name"] == "Ada"
    assert knots["visibility"] == "private"
    assert (knots["saved_count"], knots["reader_count"]) == (3, 2)
    assert (knots["written_by_ai"], other["written_by_ai"]) == (True, False)

    def found(query: str) -> list[str]:
        body = client.get(f"/api/admin/courses?{query}").json()
        ids = [item["id"] for item in body["items"]]
        assert body["total"] == len(ids)
        return ids

    assert found("q=KNO") == ["knots"]
    assert found("q=ada") == ["knots"]
    assert found("q=%25") == ["100%"]
    assert found("visibility=public") == ["100%"]
    page = client.get("/api/admin/courses?limit=1&offset=1").json()
    assert (page["total"], page["items"][0]["id"]) == (2, "100%")


def test_overview_compares_this_week_with_last(client: TestClient, db_session):
    crash = {"type": "Oops", "message": "Bad", "stage": "lessons"}
    db_session.add_all(
        [
            Author(user_id="ada", created_at=ago(days=1)),
            Author(user_id="bob", created_at=ago(days=8)),
            Author(user_id="cy", created_at=ago(days=30)),
            report("r1", ago(days=1)),
            report("r2", ago(days=1), status="done"),
            course("c1", ago(days=1), visibility_locked=True),
            course("c2", ago(days=9), visibility="public"),
            course("c3", ago(days=30), visibility="link"),
            job("ours", "failed", ago(days=1), metrics={"error": crash}),
            job("theirs", "failed", ago(days=8), uses_free_credit=False, error="Stop"),
            job("no", "refused", ago(days=1)),
        ]
    )
    db_session.commit()
    db_session.add_all(
        [
            *[
                LessonProgress(
                    user_id="ada", course_id="c1", lesson_id=x, completed_at=ago(days=1)
                )
                for x in "ab"
            ],
            *[
                GenerationStageMetric(
                    job_id=x,
                    stage="plan",
                    passed=True,
                    attempts=1,
                    input_tokens=100,
                    output_tokens=5,
                    detail={},
                    created_at=ago(days=1),
                )
                for x in ("ours", "theirs")
            ],
        ]
    )
    db_session.commit()

    body = client.get("/api/admin/overview").json()

    assert body["open_reports"] == 1
    assert body["people"] == 3
    kinds = ("public_courses", "link_courses", "private_courses", "locked_courses")
    assert [body[kind] for kind in kinds] == [1, 1, 1, 1]
    weeks = {
        name: (value["this_week"], value["last_week"])
        for name, value in body.items()
        if isinstance(value, dict)
    }
    assert weeks == {
        "new_people": (1, 1),
        "new_courses": (1, 1),
        "readers": (1, 0),
        "lessons_finished": (2, 0),
        "courses_written": (0, 0),
        "courses_failed": (1, 1),
        "topics_refused": (1, 0),
        "tokens_on_our_key": (105, 0),
    }
    ours, theirs = body["recent_failures"]
    assert (ours["error_type"], ours["error_message"]) == ("Oops", "Bad")
    assert (ours["stage"], ours["own_key"]) == ("lessons", False)
    assert (theirs["error_message"], theirs["own_key"]) == ("Stop", True)
