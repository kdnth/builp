import pytest
from fastapi.testclient import TestClient

from app.agent.assemble import assemble_course, placeholder_lesson
from app.agent.schemas import CoursePlan
from app.auth import AuthenticatedUser, get_current_user
from app.covers import _KEYWORDS, ART_GUIDE, COVER_ARTS, art_for_title, default_cover
from app.main import app
from app.models import Course as CourseModel
from tests.factories import make_plan
from tests.fake_anthropic import plan_answer

pytestmark = pytest.mark.usefixtures("courses_start_public")


@pytest.mark.parametrize(
    ("title", "art"),
    [
        # Every course that was live when covers were added.
        ("Fetching with JavaScript: Async Data for Frontend Frameworks", "loop"),
        ("Higher-Order Functions in Python: Assessment Prep", "nested"),
        ("Python Lambda Functions: From Curiosity to Confident Use", "lambda"),
        ("Dynamic Programming Fundamentals for Interview Prep", "grid"),
        ("JavaScript Array Methods: Thinking Functionally", "dots"),
        ("How Supply and Demand Set Prices", "graph"),
        ("Jazz Guitar Chords", "music"),
        ("The Roman Empire", "column"),
        ("How to Read a Dog", "paw"),
        ("Knots", "letter"),
        # A keyword inside another word is not a match.
        ("Starting a Party", "letter"),
        ("Pruning Bonsai", "letter"),
        ("", "letter"),
        ("日本の歴史", "letter"),
    ],
)
def test_title_picks_the_drawing(title: str, art: str) -> None:
    assert art_for_title(title) == art


def test_every_drawing_is_known_to_the_planner_and_the_titles() -> None:
    for art in COVER_ARTS:
        assert f"{art}:" in ART_GUIDE
    assert {art for art, _ in _KEYWORDS} == set(COVER_ARTS) - {"letter"}


def test_default_cover_never_changes_and_uses_every_color() -> None:
    assert default_cover("abc", "Knots") == default_cover("abc", "Knots")
    assert len({default_cover(str(n), "Knots").color for n in range(60)}) == 5


def _create(client: TestClient, sample_course: dict, **changes) -> dict:
    response = client.post("/api/courses", json={**sample_course, **changes})
    assert response.status_code == 201
    return response.json()


def test_courses_come_with_a_cover(client: TestClient, sample_course: dict) -> None:
    course = _create(client, sample_course, title="Jazz Guitar")
    assert course["cover"]["art"] == "music"
    listed = client.get("/api/courses").json()["items"][0]
    assert listed["cover"] == course["cover"]


def test_uploaded_cover_is_kept_and_a_bad_one_is_ignored(
    client: TestClient, sample_course: dict
) -> None:
    good = {"art": "moon", "color": "red"}
    assert _create(client, sample_course, cover=good)["cover"] == good
    for bad in ({"art": "nope", "color": "red"}, "moon", 3, {"art": ["moon"]}, []):
        assert _create(client, sample_course, cover=bad)["cover"]["art"] == "letter"


def test_author_changes_the_cover(
    client: TestClient, sample_course: dict, db_session
) -> None:
    course = _create(client, sample_course)
    new = {"art": "leaf", "color": "blue"}
    response = client.patch(f"/api/courses/{course['id']}/cover", json=new)
    assert response.status_code == 200
    assert response.json()["cover"] == new
    assert client.get(f"/api/courses/{course['id']}").json()["cover"] == new

    # An editor that still has the old cover does not undo the change.
    saved = client.put(f"/api/courses/{course['id']}", json=course)
    assert saved.json()["cover"] == new
    # And the lessons are untouched.
    row = db_session.get(CourseModel, course["id"])
    assert row.data["units"][0]["id"] == "u1"


def test_cover_change_is_checked(client: TestClient, sample_course: dict) -> None:
    course = _create(client, sample_course)
    url = f"/api/courses/{course['id']}/cover"
    assert client.patch(url, json={"art": "x", "color": "red"}).status_code == 422
    good = {"art": "leaf", "color": "blue"}
    assert client.patch("/api/courses/none/cover", json=good).status_code == 404
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(id="other")
    assert client.patch(url, json=good).status_code == 403


def test_a_new_course_uses_the_drawing_from_its_plan() -> None:
    def art(**overrides) -> str:
        plan = make_plan(**overrides)
        lessons = [[placeholder_lesson(plan.units[0].lessons[0])]]
        course = assemble_course(plan, lessons, course_type="general")
        assert course.cover is not None
        return course.cover.art

    assert art(cover_art="food") == "food"
    assert art(title="Jazz Guitar") == "music"
    assert art(cover_art="letter", title="Jazz Guitar") == "music"


@pytest.mark.parametrize("value", ["dragon", None, 4, ["moon"], ""])
def test_an_odd_drawing_never_fails_the_plan(value: object) -> None:
    plan = CoursePlan.model_validate(plan_answer(1, 1, cover_art=value))
    assert plan.cover_art == "letter"
