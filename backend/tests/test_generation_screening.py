from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest
from sqlalchemy import update
from sqlalchemy.orm import sessionmaker

from app.agent.run import run_generation_job
from app.agent.schemas import ScreeningDecision
from app.models import GenerationJob, GenerationStageMetric
from app.schemas.generation import CreateGenerationJobRequest

REFUSED = ScreeningDecision(
    allowed=False,
    category="individual_medical_advice",
    reason="This asks for advice on your own treatment, which a generated "
    "course cannot give. A course on how the medicine works is fine.",
)


def _job(**overrides) -> GenerationJob:
    values = {
        "id": "job-1",
        "owner_user_id": "user-1",
        "status": "pending",
        "topic": "t",
        "audience": "a",
        "num_units": 1,
        "lessons_per_unit": 1,
    }
    values.update(overrides)
    return GenerationJob(**values)


def _run(db_session, decision):
    db_session.add(_job())
    db_session.commit()
    factory = sessionmaker(bind=db_session.get_bind())
    generated = []

    def fake_run_generation(**kwargs):
        generated.append(kwargs)
        raise RuntimeError("stop after screening")

    with (
        patch("app.agent.run.SessionLocal", factory),
        patch("app.agent.run.run_generation", fake_run_generation),
        patch("app.agent.run.screen_topic", return_value=decision) as screen,
    ):
        run_generation_job("job-1")

    db_session.expire_all()
    return db_session.get(GenerationJob, "job-1"), generated, screen


def test_a_refused_topic_stops_before_any_generation(db_session):
    job, generated, _ = _run(db_session, REFUSED)

    assert job.status == "refused"
    assert job.refusal_category == "individual_medical_advice"
    assert "own treatment" in job.refusal_reason
    assert job.error is None
    assert generated == []


def test_screening_is_recorded_as_a_stage(db_session):
    _run(db_session, REFUSED)

    stages = [row.stage for row in db_session.query(GenerationStageMetric).all()]
    assert stages == ["screening"]


def test_an_allowed_topic_continues_to_generation(db_session):
    job, generated, screen = _run(db_session, ScreeningDecision(allowed=True))

    assert job.status == "failed"
    assert len(generated) == 1
    assert screen.call_count == 1


def test_a_refused_job_does_not_use_the_daily_credit(client, db_session):
    with patch("app.routers.generation.run_generation_job"):
        first = client.post(
            "/api/generation-jobs", json={"topic": "x", "audience": "y"}
        )
        db_session.get(GenerationJob, first.json()["id"]).status = "refused"
        db_session.commit()

        second = client.post(
            "/api/generation-jobs", json={"topic": "x2", "audience": "y2"}
        )

    assert second.status_code == 201


def _create(client, status=None, db_session=None, **payload):
    with patch("app.routers.generation.run_generation_job"):
        response = client.post(
            "/api/generation-jobs", json={"topic": "x", "audience": "y", **payload}
        )
    if status is not None:
        db_session.get(GenerationJob, response.json()["id"]).status = status
        db_session.commit()
    return response


def test_a_failed_job_gives_the_daily_credit_back(client, db_session):
    _create(client, "failed", db_session)

    assert _create(client).status_code == 201


def test_a_finished_course_uses_the_daily_credit(client, db_session):
    _create(client, "succeeded", db_session)

    response = _create(client)

    assert response.status_code == 429
    assert "in about 24 hours" in response.json()["detail"]


@pytest.mark.parametrize(("status", "cap"), [("failed", 3), ("refused", 10)])
def test_attempts_without_a_course_are_capped(client, db_session, status, cap):
    for _ in range(cap):
        assert _create(client, status, db_session).status_code == 201

    response = _create(client)

    assert response.status_code == 429
    assert "taking a break" in response.json()["detail"]


def test_a_course_made_with_an_own_key_leaves_the_credit(client, db_session):
    _create(
        client,
        "succeeded",
        db_session,
        generation_mode="provider_api_key",
        provider="anthropic",
        provider_api_key="sk-user",
    )

    assert _create(client).status_code == 201


def test_a_job_lost_to_a_restart_does_not_hold_the_credit(client, db_session):
    job_id = _create(client, "running", db_session).json()["id"]
    db_session.execute(
        update(GenerationJob)
        .where(GenerationJob.id == job_id)
        .values(updated_at=datetime.now(UTC) - timedelta(minutes=20))
    )
    db_session.commit()

    assert _create(client).status_code == 201


def test_refusal_fields_are_returned_by_the_api(client, db_session):
    with patch("app.routers.generation.run_generation_job"):
        job_id = client.post(
            "/api/generation-jobs", json={"topic": "x", "audience": "y"}
        ).json()["id"]
    job = db_session.get(GenerationJob, job_id)
    job.status = "refused"
    job.refusal_category = "operational_harm"
    job.refusal_reason = "No."
    db_session.commit()

    body = client.get(f"/api/generation-jobs/{job_id}").json()
    assert body["status"] == "refused"
    assert body["refusal_category"] == "operational_harm"
    assert body["refusal_reason"] == "No."


def test_programming_course_must_say_whether_its_code_runs():
    with pytest.raises(ValueError, match="javascript, python or none"):
        CreateGenerationJobRequest(topic="t", audience="a", language="auto")


def test_programming_course_can_be_about_a_language_we_cannot_run():
    request = CreateGenerationJobRequest(topic="Go", audience="a", language="none")
    assert request.course_type == "programming"
    assert request.language == "none"
    assert request.reading_style == "single"


def test_programming_course_defaults_to_javascript_and_one_long_read():
    request = CreateGenerationJobRequest(topic="t", audience="a")
    assert request.language == "javascript"
    assert request.reading_style == "single"
    assert request.course_type == "programming"
    assert request.level == "beginner"


def test_general_course_defaults_to_auto_language_and_quick_checks():
    request = CreateGenerationJobRequest(topic="t", audience="a", course_type="general")
    assert request.language == "auto"
    assert request.reading_style == "interleaved"


def test_general_course_can_forbid_or_fix_code_practice():
    assert (
        CreateGenerationJobRequest(
            topic="t", audience="a", course_type="general", language="none"
        ).language
        == "none"
    )
    assert (
        CreateGenerationJobRequest(
            topic="t", audience="a", course_type="general", language="python"
        ).language
        == "python"
    )


def test_context_fields_have_a_length_limit():
    with pytest.raises(ValueError):
        CreateGenerationJobRequest(topic="t", audience="a", notes="x" * 1001)
    with pytest.raises(ValueError):
        CreateGenerationJobRequest(topic="t", audience="a", learning_goals="x" * 1001)


def test_user_context_is_stored_and_returned(client, db_session):
    with patch("app.routers.generation.run_generation_job"):
        body = client.post(
            "/api/generation-jobs",
            json={
                "topic": "Macroeconomics",
                "audience": "students",
                "course_type": "general",
                "learning_goals": "read a supply curve",
                "level": "intermediate",
                "notes": "UK spelling",
            },
        ).json()

    assert body["course_type"] == "general"
    assert body["language"] == "auto"
    assert body["reading_style"] == "interleaved"
    assert body["level"] == "intermediate"
    assert body["learning_goals"] == "read a supply curve"
    assert body["notes"] == "UK spelling"

    stored = db_session.get(GenerationJob, body["id"])
    assert stored.course_type == "general"
    assert stored.notes == "UK spelling"
