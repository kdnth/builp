"""Private courses: who can open them, and who can change that."""

import pytest
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser, get_current_user, get_current_user_optional
from app.config import Settings, get_settings
from app.main import app
from app.models import Course

ADMIN = {"email": "owner@example.com", "email_verified": True}


@pytest.fixture(autouse=True)
def _settings(client: TestClient):
    app.dependency_overrides[get_settings] = lambda: Settings(
        admin_emails="owner@example.com"
    )


def sign_in(user_id: str, **fields) -> None:
    user = AuthenticatedUser(id=user_id, **fields)
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_current_user_optional] = lambda: user


def sign_out() -> None:
    app.dependency_overrides[get_current_user_optional] = lambda: None


@pytest.fixture
def course_id(client: TestClient, sample_course: dict) -> str:
    """Made by "author", and left as it starts out."""
    sign_in("author")
    return client.post("/api/courses", json=sample_course).json()["id"]


def set_visibility(client: TestClient, course_id: str, visibility: str):
    return client.patch(
        f"/api/courses/{course_id}/visibility", json={"visibility": visibility}
    )


def listed(client: TestClient, query: str = "") -> list[str]:
    items = client.get(f"/api/courses{query}").json()["items"]
    return [course["id"] for course in items]


def shelf(client: TestClient) -> list[str]:
    return [book["id"] for book in client.get("/api/shelf").json()["books"]]


def test_a_new_course_is_private_and_its_author_can_use_it(client, course_id):
    course = client.get(f"/api/courses/{course_id}").json()
    assert course["visibility"] == "private"
    assert course["can_set_visibility"] is True
    assert shelf(client) == [course_id]
    lesson = f"/api/courses/{course_id}/progress/lessons/l1/complete"
    assert client.post(lesson).status_code == 200


def test_a_course_file_cannot_make_itself_public(client, sample_course):
    created = client.post(
        "/api/courses", json={**sample_course, "visibility": "public"}
    ).json()
    assert created["visibility"] == "private"
    path = f"/api/courses/{created['id']}"
    edited = client.put(path, json={**sample_course, "visibility": "public"})
    assert edited.json()["visibility"] == "private"


def test_every_way_in_is_closed_to_others(client, sample_course, course_id):
    path = f"/api/courses/{course_id}"
    sign_in("stranger")
    cover = {"art": "lines", "color": "blue"}
    responses = [
        client.get(path),
        client.put(path, json=sample_course),
        client.delete(path),
        client.patch(f"{path}/tags", json={"tags": ["x"]}),
        client.patch(f"{path}/cover", json=cover),
        set_visibility(client, course_id, "public"),
        client.post(f"{path}/save"),
        client.delete(f"{path}/save"),
        client.get(f"{path}/progress"),
        client.post(f"{path}/progress/lessons/l1/complete"),
        client.put(f"/api/shelf/display/{course_id}"),
    ]
    missing = client.get("/api/courses/no-such-course")
    # The same answer as a course that isn't there, so nobody can tell.
    assert client.get(path).json() == missing.json()
    allowed = {404, 422}  # 422 when the body is refused before the course is read.
    assert {response.status_code for response in responses} <= allowed
    assert [r.status_code for r in responses].count(404) >= len(responses) - 1
    sign_out()
    assert client.get(path).status_code == 404


def test_private_courses_are_in_no_shared_list(client, course_id):
    for query in ("", "?q=Test", "?owner_user_id=author", "?for_user_id=author"):
        sign_in("stranger")
        assert listed(client, query) == []
        sign_out()
        assert listed(client, query) == []
    # Explore leaves out your own too, or it would look public.
    sign_in("author")
    assert listed(client) == []
    assert listed(client, "?for_user_id=author") == [course_id]
    sign_in("admin", **ADMIN)
    assert listed(client) == []


def test_the_author_can_publish_and_take_back(client, course_id):
    assert set_visibility(client, course_id, "public").json()["visibility"] == "public"
    sign_in("reader")
    assert listed(client) == [course_id]
    course = client.get(f"/api/courses/{course_id}").json()
    assert course["can_set_visibility"] is False
    assert set_visibility(client, course_id, "private").status_code == 403

    client.post(f"/api/courses/{course_id}/save")
    client.post(f"/api/courses/{course_id}/progress/lessons/l1/complete")
    client.put(f"/api/shelf/display/{course_id}")

    sign_in("author")
    client.put(f"/api/shelf/display/{course_id}")
    set_visibility(client, course_id, "private")
    assert client.get("/api/shelf").json()["books"][0]["displayed_at"]
    sign_in("reader")
    assert shelf(client) == []

    sign_in("author")
    set_visibility(client, course_id, "public")
    sign_in("reader")
    [book] = client.get("/api/shelf").json()["books"]
    assert book["completed_count"] == 1
    assert book["displayed_at"] is None


def test_an_admin_can_open_and_change_any_course(client, course_id):
    sign_in("admin", **ADMIN)
    course = client.get(f"/api/courses/{course_id}").json()
    assert course["can_set_visibility"] is True
    changed = set_visibility(client, course_id, "public").json()
    assert (changed["visibility"], changed["saved"]) == ("public", False)
    # Being an admin is not being the author.
    tags = client.patch(f"/api/courses/{course_id}/tags", json={"tags": []})
    assert tags.status_code == 403


def test_an_unverified_admin_email_opens_nothing(client, course_id):
    sign_in("fake", email="owner@example.com", email_verified=False)
    assert client.get(f"/api/courses/{course_id}").status_code == 404


def test_only_public_and_private_are_accepted(client, course_id, db_session):
    assert set_visibility(client, course_id, "secret").status_code == 422
    assert db_session.get(Course, course_id).visibility == "private"


def test_a_link_opens_for_anyone_but_nothing_leads_to_it(client, course_id):
    assert set_visibility(client, course_id, "link").json()["visibility"] == "link"
    for query in ("", "?q=Test", "?owner_user_id=author", "?for_user_id=author"):
        sign_in("stranger")
        assert listed(client, query) == []
        sign_out()
        assert listed(client, query) == []
    assert client.get(f"/api/courses/{course_id}").status_code == 200

    sign_in("friend")
    assert client.post(f"/api/courses/{course_id}/save").status_code == 204
    assert shelf(client) == [course_id]
    lesson = f"/api/courses/{course_id}/progress/lessons/l1/complete"
    assert client.post(lesson).status_code == 200
    assert set_visibility(client, course_id, "public").status_code == 403


def lock_state(client: TestClient, course_id: str) -> tuple[str, bool, bool]:
    body = client.get(f"/api/courses/{course_id}").json()
    return body["visibility"], body["visibility_locked"], body["can_set_visibility"]


def test_an_admins_private_locks_the_author_out_of_sharing(
    client, sample_course, course_id
):
    set_visibility(client, course_id, "public")
    sign_in("admin", **ADMIN)
    assert set_visibility(client, course_id, "private").json()["visibility_locked"]
    assert lock_state(client, course_id) == ("private", True, True)

    sign_in("author")
    assert lock_state(client, course_id) == ("private", True, False)
    for visibility in ("public", "link", "private"):
        response = set_visibility(client, course_id, visibility)
        assert response.status_code == 403
        assert "locked" in response.json()["detail"]
    # They can still fix what's wrong with it, and that opens nothing.
    edited = client.put(f"/api/courses/{course_id}", json=sample_course).json()
    assert (edited["visibility_locked"], edited["can_set_visibility"]) == (True, False)
    assert lock_state(client, course_id) == ("private", True, False)


@pytest.mark.parametrize(
    "opened",
    [{"visibility": "private", "locked": False}, {"visibility": "public"}],
)
def test_an_admin_can_give_it_back(client, course_id, opened):
    sign_in("admin", **ADMIN)
    set_visibility(client, course_id, "private")
    client.patch(f"/api/courses/{course_id}/visibility", json=opened)
    sign_in("author")
    assert lock_state(client, course_id) == (opened["visibility"], False, True)
    assert set_visibility(client, course_id, "link").status_code == 200


def test_only_admins_lock_and_not_their_own_by_accident(client, course_id):
    lock = {"visibility": "private", "locked": True}
    path = f"/api/courses/{course_id}/visibility"
    assert client.patch(path, json=lock).status_code == 403
    sign_in("author", **ADMIN)
    assert not set_visibility(client, course_id, "private").json()["visibility_locked"]


def test_a_lock_only_goes_with_private(client, course_id):
    sign_in("admin", **ADMIN)
    path = f"/api/courses/{course_id}/visibility"
    body = client.patch(path, json={"visibility": "public", "locked": True}).json()
    assert (body["visibility"], body["visibility_locked"]) == ("public", False)
