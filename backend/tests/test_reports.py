import pytest
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser, get_current_user_optional
from app.config import Settings, get_settings
from app.main import app
from app.models import Course, GenerationJob, Report
from app.routers import reports

KEY = "a-long-random-reports-key"
WITH_KEY = {"X-Reports-Key": KEY}


@pytest.fixture(autouse=True)
def _settings(client: TestClient):
    reports._per_sender.clear()
    app.dependency_overrides[get_settings] = lambda: Settings(
        admin_emails="Owner@example.com, second@example.com", reports_key=KEY
    )


def sign_in(user: AuthenticatedUser | None) -> None:
    app.dependency_overrides[get_current_user_optional] = lambda: user


def send(client: TestClient, **fields):
    return client.post("/api/reports", json={"message": "It broke", **fields})


def test_someone_signed_out_can_send_a_report(client: TestClient):
    sign_in(None)

    response = send(
        client,
        kind="question",
        contact_email=" me@example.com ",
        page="/courses/c/units/u",
        page_detail="Lesson: Loops, step 2 of 4",
    )

    assert response.status_code == 201
    [report] = client.get("/api/reports", headers=WITH_KEY).json()["items"]
    assert report["message"] == "It broke"
    assert report["contact_email"] == "me@example.com"
    assert report["page"] == "/courses/c/units/u"
    assert report["page_detail"] == "Lesson: Loops, step 2 of 4"
    assert report["user_id"] is None
    assert report["status"] == "new"


@pytest.mark.parametrize("message", ["", "   ", "x" * 4001])
def test_a_report_needs_a_sensible_message(client: TestClient, message: str):
    assert send(client, message=message).status_code == 422


@pytest.mark.parametrize(
    ("user", "allowed"),
    [
        (None, False),
        (AuthenticatedUser("u", "stranger@example.com", True), False),
        # Anyone can sign up with the owner's address. They can't verify it.
        (AuthenticatedUser("u", "owner@example.com", False), False),
        (AuthenticatedUser("u", "owner@example.com", True), True),
        (AuthenticatedUser("u", "second@example.com", True), True),
    ],
)
def test_only_verified_admins_can_read(client: TestClient, user, allowed: bool):
    report_id = send(client).json()["id"]
    sign_in(user)

    assert client.get("/api/reports/access").json() == {"allowed": allowed}
    expected = 200 if allowed else 403
    path = f"/api/reports/{report_id}"
    assert client.get("/api/reports").status_code == expected
    assert client.patch(path, json={"status": "done"}).status_code == expected
    note = client.post(f"{path}/notes", json={"body": "hi"})
    assert note.status_code == expected
    assert client.delete(path).status_code == (204 if allowed else 403)


@pytest.mark.parametrize("configured", [None, "", "short"])
def test_a_missing_or_weak_key_opens_nothing(client: TestClient, configured):
    app.dependency_overrides[get_settings] = lambda: Settings(reports_key=configured)
    sign_in(None)

    for sent in ("", "short", "None"):
        response = client.get("/api/reports", headers={"X-Reports-Key": sent})
        assert response.status_code == 403


def test_a_wrong_key_is_refused(client: TestClient):
    response = client.get("/api/reports", headers={"X-Reports-Key": KEY + "x"})
    assert response.status_code == 403


def test_working_through_a_report(client: TestClient):
    report_id = send(client).json()["id"]
    path = f"/api/reports/{report_id}"

    client.post(f"{path}/notes", json={"body": "Looking"}, headers=WITH_KEY)
    sign_in(AuthenticatedUser("u", "owner@example.com", True))
    client.post(f"{path}/notes", json={"body": "Thanks"})
    done = client.patch(path, json={"status": "done"}).json()

    assert [(n["author"], n["body"]) for n in done["notes"]] == [
        ("Claude", "Looking"),
        ("owner", "Thanks"),
    ]
    assert client.get("/api/reports").json() == {"items": [], "open_count": 0}
    assert len(client.get("/api/reports?show=done").json()["items"]) == 1


def test_a_report_about_a_failed_course_shows_the_real_error(
    client: TestClient, db_session
):
    error = {"type": "UnreadableOutput", "stage": "outline"}
    db_session.add(
        GenerationJob(
            id="job-1",
            owner_user_id="someone",
            status="failed",
            topic="Ice",
            audience="x",
            num_units=1,
            lessons_per_unit=1,
            metrics={"error": error},
        )
    )
    db_session.commit()
    send(client, job_id="job-1")
    send(client, job_id="made-up")

    made_up, real = client.get("/api/reports", headers=WITH_KEY).json()["items"]

    assert real["job"]["error"] == error
    assert made_up["job"] is None


def test_one_sender_is_limited_and_others_are_not(client: TestClient):
    codes = [send(client).status_code for _ in range(6)]
    assert codes == [201] * 5 + [429]

    sign_in(None)
    assert send(client).status_code == 201


def test_a_flood_is_limited_overall(client: TestClient, db_session, monkeypatch):
    monkeypatch.setattr(reports, "_DAILY_LIMIT", 1)
    db_session.add(Report(id="r", kind="problem", message="x"))
    db_session.commit()

    assert send(client).status_code == 429


def test_a_crash_report_carries_the_browsers_error(client: TestClient):
    send(client, error_detail="TypeError: x is null\x00\n  at Page")

    [report] = client.get("/api/reports", headers=WITH_KEY).json()["items"]

    assert report["error_detail"] == "TypeError: x is null\n  at Page"


def test_an_appeal_shows_the_course_and_whether_its_really_theirs(
    client: TestClient, db_session
):
    db_session.add(
        Course(
            id="c",
            title="Knots",
            data={},
            owner_user_id="ada",
            visibility_locked=True,
        )
    )
    db_session.commit()
    for sender in ("ada", "mallory"):
        sign_in(AuthenticatedUser(sender))
        sent = send(client, kind="appeal", course_id="c")
        assert sent.status_code == 201
        # What was sent back says nothing about the course.
        assert set(sent.json()) == {"id"}
    send(client, kind="appeal", course_id="gone")

    items = client.get("/api/reports", headers=WITH_KEY).json()["items"]
    found = {
        item["user_id"]: item["course"] for item in items if item["course_id"] == "c"
    }
    assert found["ada"]["title"] == "Knots"
    assert found["ada"]["visibility_locked"] is True
    assert found["ada"]["sent_by_author"] is True
    assert found["mallory"]["sent_by_author"] is False
    assert [i["course"] for i in items if i["course_id"] == "gone"] == [None]
