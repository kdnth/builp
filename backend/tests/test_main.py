from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app.config import get_settings
from app.database import engine, get_db
from app.main import app


def test_a_crash_still_has_cors_headers():
    def broken_db():
        raise OperationalError("SELECT 1", {}, Exception("connection is closed"))

    origin = get_settings().cors_origins[0]
    app.dependency_overrides[get_db] = broken_db
    try:
        response = TestClient(app).get("/api/courses", headers={"Origin": origin})
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == origin


def test_connections_are_checked_before_use():
    assert engine.pool._pre_ping is True
