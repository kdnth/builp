import copy
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.auth import (
    AuthenticatedUser,
    get_current_user,
    get_current_user_optional,
)
from app.main import app
from app.models import Course as CourseModel
from app.models import DisplayedCourse, LessonProgress

pytestmark = pytest.mark.usefixtures("courses_start_public")


def _sign_in(user_id: str) -> None:
    user = AuthenticatedUser(id=user_id)
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_current_user_optional] = lambda: user


@pytest.fixture
def make_course(client: TestClient, sample_course: dict):
    """A course with two units of two lessons, made by the signed-in user."""

    def _make(title: str = "Knots") -> str:
        course = copy.deepcopy(sample_course)
        course["title"] = title
        lesson = course["units"][0]["lessons"][0]
        course["units"] = [
            {
                "id": f"u{u}",
                "title": f"Unit {u}",
                "lessons": [
                    {**lesson, "id": f"l{u}{n}", "title": f"Lesson {u}.{n}"}
                    for n in (1, 2)
                ],
            }
            for u in (1, 2)
        ]
        response = client.post("/api/courses", json=course)
        assert response.status_code == 201
        return response.json()["id"]

    return _make


def _books(client: TestClient) -> list[dict]:
    response = client.get("/api/shelf")
    assert response.status_code == 200
    return response.json()["books"]


def _finish(client: TestClient, course_id: str, *lessons: str) -> None:
    for lesson in lessons:
        url = f"/api/courses/{course_id}/progress/lessons/{lesson}/complete"
        assert client.post(url).status_code == 200


def test_empty_shelf(client: TestClient) -> None:
    assert client.get("/api/shelf").json() == {"books": [], "display_limit": 3}


def test_shelf_needs_an_account(client: TestClient) -> None:
    del app.dependency_overrides[get_current_user]
    assert client.get("/api/shelf").status_code in (401, 503)


def test_book_shows_progress_and_what_is_next(client: TestClient, make_course) -> None:
    course_id = make_course()
    [book] = _books(client)
    assert (book["completed_count"], book["lesson_count"]) == (0, 4)
    assert book["last_read_at"] is None
    assert book["next_lesson"] == {"title": "Lesson 1.1", "unit_id": "u1"}

    _finish(client, course_id, "l11", "l12")
    [book] = _books(client)
    assert book["completed_count"] == 2
    assert book["last_read_at"] is not None
    assert book["next_lesson"] == {"title": "Lesson 2.1", "unit_id": "u2"}

    _finish(client, course_id, "l21", "l22")
    [book] = _books(client)
    assert book["completed_count"] == 4
    assert book["next_lesson"] is None


def test_removed_lessons_do_not_count(
    client: TestClient, make_course, db_session
) -> None:
    course_id = make_course()
    db_session.add(
        LessonProgress(user_id="user-1", course_id=course_id, lesson_id="gone")
    )
    db_session.commit()
    [book] = _books(client)
    assert book["completed_count"] == 0


def test_last_read_is_the_latest_lesson(
    client: TestClient, make_course, db_session
) -> None:
    course_id = make_course()
    now = datetime.now(UTC)
    for days, lesson in ((1, "l12"), (5, "l11")):
        db_session.add(
            LessonProgress(
                user_id="user-1",
                course_id=course_id,
                lesson_id=lesson,
                completed_at=now - timedelta(days=days),
            )
        )
    db_session.commit()
    [book] = _books(client)
    assert book["last_read_at"].startswith((now - timedelta(days=1)).date().isoformat())


def test_shelf_holds_made_and_saved_courses_only(
    client: TestClient, make_course
) -> None:
    theirs, unsaved = make_course("Theirs"), make_course("Unsaved")
    _sign_in("reader")
    assert _books(client) == []
    client.post(f"/api/courses/{theirs}/save")
    mine = make_course("Mine")
    assert {book["id"] for book in _books(client)} == {theirs, mine}
    assert unsaved not in {book["id"] for book in _books(client)}


def test_other_peoples_progress_and_display_stay_theirs(
    client: TestClient, make_course
) -> None:
    course_id = make_course()
    _finish(client, course_id, "l11")
    client.put(f"/api/shelf/display/{course_id}")
    _sign_in("reader")
    client.post(f"/api/courses/{course_id}/save")
    [book] = _books(client)
    assert book["completed_count"] == 0
    assert book["displayed_at"] is None
    # And taking it off their own display leaves the author's alone.
    client.delete(f"/api/shelf/display/{course_id}")
    _sign_in("user-1")
    assert _books(client)[0]["displayed_at"] is not None


def test_a_damaged_course_does_not_empty_the_shelf(
    client: TestClient, make_course, db_session
) -> None:
    make_course("Good")
    for number, data in enumerate(({}, {"units": "x"}, {"units": [{"lessons": 3}]})):
        db_session.add(
            CourseModel(
                id=f"bad{number}", title="Bad", data=data, owner_user_id="user-1"
            )
        )
    db_session.commit()
    books = {book["title"]: book for book in _books(client)}
    assert books["Good"]["lesson_count"] == 4
    assert books["Bad"]["next_lesson"] is None


def test_display_holds_three(client: TestClient, make_course) -> None:
    ids = [make_course(str(n)) for n in range(4)]
    for course_id in ids[:3]:
        assert client.put(f"/api/shelf/display/{course_id}").status_code == 204
    # Asking again for one that is there is fine, even when full.
    assert client.put(f"/api/shelf/display/{ids[0]}").status_code == 204
    full = client.put(f"/api/shelf/display/{ids[3]}")
    assert full.status_code == 409
    assert "full" in full.json()["detail"]

    assert client.delete(f"/api/shelf/display/{ids[1]}").status_code == 204
    assert client.delete(f"/api/shelf/display/{ids[1]}").status_code == 204
    assert client.put(f"/api/shelf/display/{ids[3]}").status_code == 204
    shown = {book["id"] for book in _books(client) if book["displayed_at"]}
    assert shown == {ids[0], ids[2], ids[3]}


def test_only_my_courses_can_go_on_display(client: TestClient, make_course) -> None:
    course_id = make_course()
    assert client.put("/api/shelf/display/none").status_code == 404
    _sign_in("reader")
    assert client.put(f"/api/shelf/display/{course_id}").status_code == 403


def test_removing_a_saved_course_takes_it_off_display(
    client: TestClient, make_course, db_session
) -> None:
    course_id = make_course()
    _sign_in("reader")
    client.post(f"/api/courses/{course_id}/save")
    client.put(f"/api/shelf/display/{course_id}")
    client.delete(f"/api/courses/{course_id}/save")
    assert db_session.query(DisplayedCourse).count() == 0
    client.post(f"/api/courses/{course_id}/save")
    assert _books(client)[0]["displayed_at"] is None
