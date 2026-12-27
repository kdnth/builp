import pytest
from fastapi.testclient import TestClient

from app.auth import AuthenticatedUser, get_current_user, get_current_user_optional
from app.authors import clean_name
from app.config import Settings, get_settings
from app.main import app
from app.models import Author

pytestmark = pytest.mark.usefixtures("courses_start_public")


@pytest.fixture(autouse=True)
def _settings(client: TestClient):
    app.dependency_overrides[get_settings] = lambda: Settings(
        admin_emails="Owner@example.com"
    )


def sign_in(user_id: str = "user-1", **fields) -> None:
    user = AuthenticatedUser(id=user_id, **fields)
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_current_user_optional] = lambda: user


def owner(**fields) -> dict:
    return {
        "user_id": "owner",
        "name": "Olive Park",
        "email": "owner@example.com",
        "email_verified": True,
        **fields,
    }


def test_a_new_course_shows_its_authors_first_name(client, sample_course):
    sign_in(name="Ada Lovelace", email="ada@example.com", email_verified=True)

    created = client.post("/api/courses", json=sample_course).json()

    author = {"name": "Ada", "verified": False}
    assert created["author"] == author
    assert client.get("/api/courses").json()["items"][0]["author"] == author
    assert client.get(f"/api/courses/{created['id']}").json()["author"] == author
    assert client.get("/api/shelf").json()["books"][0]["author"] == author
    assert "Lovelace" not in client.get("/api/courses").text


def test_the_owners_courses_are_verified(client, sample_course):
    sign_in(**owner())
    client.post("/api/courses", json=sample_course)

    sign_in("someone-else")
    author = client.get("/api/courses").json()["items"][0]["author"]
    assert author == {"name": "Olive", "verified": True}


@pytest.mark.parametrize(
    "claims", [{"email_verified": False}, {"email": "other@example.com"}]
)
def test_only_a_proven_owner_gets_the_badge(client, sample_course, claims):
    sign_in(**owner(**claims))
    created = client.post("/api/courses", json=sample_course).json()
    assert created["author"]["verified"] is False


def test_a_course_file_cannot_claim_an_author(client, sample_course):
    sign_in(name="Mal")
    sample_course["author"] = {"name": "Olive", "verified": True}
    created = client.post("/api/courses", json=sample_course).json()
    assert created["author"] == {"name": "Mal", "verified": False}


def test_older_courses_get_an_author_when_theirs_comes_back(
    client, sample_course, db_session
):
    sign_in(**owner())
    client.post("/api/courses", json=sample_course)
    db_session.query(Author).delete()
    db_session.commit()
    assert client.get("/api/courses").json()["items"][0]["author"] is None

    client.get("/api/shelf")
    author = client.get("/api/courses").json()["items"][0]["author"]
    assert author == {"name": "Olive", "verified": True}


def test_losing_the_role_loses_the_badge(client, sample_course):
    sign_in(**owner())
    client.post("/api/courses", json=sample_course)
    app.dependency_overrides[get_settings] = lambda: Settings(admin_emails="")
    client.get("/api/shelf")
    assert client.get("/api/courses").json()["items"][0]["author"]["verified"] is False


def test_renaming_reaches_every_course_and_sticks(client, sample_course):
    sign_in(name="Ada Lovelace")
    client.post("/api/courses", json=sample_course)
    client.post("/api/courses", json=sample_course)

    renamed = client.put(
        "/api/authors/me", json={"name": "  Countess   Ada ✅", "verified": True}
    )

    assert renamed.json() == {"name": "Countess Ada", "verified": False}
    client.get("/api/shelf")
    items = client.get("/api/courses").json()["items"]
    assert {item["author"]["name"] for item in items} == {"Countess Ada"}


@pytest.mark.parametrize("name", ["", "   ", "✓✓", "...", "x" * 41])
def test_a_name_has_to_be_a_name(client, name):
    response = client.put("/api/authors/me", json={"name": name})
    assert response.status_code == 422
    assert "Pick a name" in response.json()["detail"]


@pytest.mark.parametrize("name", [None, "", "ada@example.com"])
def test_an_account_without_a_usable_name_shows_none(client, sample_course, name):
    sign_in(name=name)
    assert client.post("/api/courses", json=sample_course).json()["author"] is None


def test_names_keep_letters_from_any_language():
    assert clean_name("José O'Neil-Ñúñez") == "José O'Neil-Ñúñez"
    assert clean_name("李 小龙") == "李 小龙"
    assert clean_name("a\u202eb\x00c") == "abc"
