"""Whole jobs, over HTTP, against a fake Anthropic API."""

import json
from collections.abc import Iterator
from pathlib import Path

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.agent.llm import GenerationModelConfig
from app.agent.run import _sanitize_error, run_generation_job
from app.database import Base
from app.models import Course, GenerationJob
from tests.fake_anthropic import (
    code_practice_answer,
    default_answer,
    lesson_answer,
    plan_answer,
)


@pytest.fixture
def db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Session]:
    """A file database: parallel lessons each write from their own thread,
    which one shared in-memory connection cannot take."""
    engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}")
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    monkeypatch.setattr("app.agent.run.SessionLocal", factory)
    with factory() as session:
        yield session
    engine.dispose()


def _run_job(
    db: Session, *, model_config: GenerationModelConfig | None = None, **overrides
) -> GenerationJob:
    values = {
        "id": "job-1",
        "owner_user_id": "user-1",
        "topic": "Ice",
        "audience": "Anyone",
        "num_units": 1,
        "lessons_per_unit": 2,
        "course_type": "general",
        "language": "auto",
    }
    db.add(GenerationJob(**{**values, **overrides}))
    db.commit()
    run_generation_job("job-1", model_config)
    db.expire_all()
    return db.get(GenerationJob, "job-1")


def _answer_with(**answers):
    def respond(kind: str, body: dict):
        answer = answers.get(kind)
        return default_answer(kind, body) if answer is None else answer

    return respond


def test_a_course_takes_one_call_per_lesson_plus_two(api, db):
    api.respond = _answer_with(CoursePlan=plan_answer(3, 3))

    job = _run_job(db, num_units=3, lessons_per_unit=3)

    assert (job.status, job.error) == ("succeeded", None)
    assert len(api.requests) == 11
    assert job.lessons_completed == job.lessons_total == 9
    course = db.get(Course, job.course_id)
    assert course.owner_user_id == "user-1"
    assert course.course_type == course.data["courseType"] == "general"
    assert job.metrics["calls"] == {"screen": 1, "plan": 1, "lesson": 9}


def test_a_course_can_be_as_long_as_the_plan_says(api, db):
    api.respond = _answer_with(CoursePlan=plan_answer(2, 1))

    job = _run_job(db, num_units=None, lessons_per_unit=None)

    assert job.status == "succeeded"
    assert job.lessons_completed == job.lessons_total == 2
    assert (job.num_units, job.lessons_per_unit) == (None, None)


def test_calls_are_held_to_the_schema_and_share_a_cached_prompt(api, db):
    _run_job(db)

    lessons = [body for kind, body in api.requests if kind == "LessonContentWithGames"]
    assert all(b["output_config"]["format"]["type"] == "json_schema" for b in lessons)
    assert all(b["max_tokens"] <= 32_000 for b in lessons)
    systems = {json.dumps(body["system"]) for body in lessons}
    assert len(systems) == 1
    assert "cache_control" in systems.pop()


def test_an_unreadable_answer_is_asked_for_again(api, db):
    def respond(kind, body):
        if kind == "CoursePlan" and api.count("CoursePlan") == 1:
            return "Sure! Here is your plan"
        return default_answer(kind, body)

    api.respond = respond

    assert _run_job(db).status == "succeeded"
    assert api.count("CoursePlan") == 2


def test_an_answer_that_stays_unreadable_fails_with_a_readable_message(api, db, caplog):
    api.respond = _answer_with(CoursePlan={"title": "No units"})

    job = _run_job(db)

    assert job.status == "failed"
    assert job.error == "We hit a problem while writing your course. Try again."
    assert job.metrics["error"]["type"] == "UnreadableOutput"
    assert job.metrics["error"]["stage"] == "outline"
    assert "valid CoursePlan" in job.metrics["error"]["message"]
    assert f"GENERATION_FAILED job={job.id} stage=outline" in caplog.text
    assert api.count("CoursePlan") == 2


def test_stringified_and_half_broken_output_still_makes_a_course(api, db):
    lesson = lesson_answer()
    activities = lesson["sections"][0]["activities"]
    activities.append({"type": "ordering", "items": ["1"]})
    lesson["sections"][0]["activities"] = json.dumps(activities)
    lesson["sections"] = json.dumps(lesson["sections"])
    api.respond = _answer_with(LessonContentWithGames=lesson)

    job = _run_job(db)

    assert job.status == "succeeded"
    assert api.count("LessonContentWithGames") == 2
    pages = db.get(Course, job.course_id).data["units"][0]["lessons"][0]["pages"]
    assert [page["kind"] for page in pages] == ["written", "interactive"]
    assert len(pages[1]["practice"]["activities"]) == 1


def _code_plan() -> dict:
    plan = plan_answer(1, 1, code_practice_policy="javascript")
    plan["units"][0]["lessons"][0]["include_code_practice"] = True
    return plan


def _page_kinds(db: Session, job: GenerationJob) -> list[str]:
    lesson = db.get(Course, job.course_id).data["units"][0]["lessons"][0]
    return [page["kind"] for page in lesson["pages"]]


def test_a_broken_code_practice_is_fixed_without_rewriting_the_lesson(api, db):
    api.respond = _answer_with(
        CoursePlan=_code_plan(),
        LessonContent=lesson_answer(code_practice=code_practice_answer(broken=True)),
        GeneratedFunctionPractice=code_practice_answer(),
    )

    job = _run_job(db, language="javascript", course_type="programming")

    assert _page_kinds(db, job) == ["written", "code", "interactive"]
    assert api.count("LessonContent") == 1
    assert api.count("GeneratedFunctionPractice") == 1


def test_a_code_practice_that_stays_broken_is_left_out(api, db):
    broken = code_practice_answer(broken=True)
    api.respond = _answer_with(
        CoursePlan=_code_plan(),
        LessonContent=lesson_answer(code_practice=broken),
        GeneratedFunctionPractice=broken,
    )

    job = _run_job(db, language="javascript", course_type="programming")

    assert job.status == "succeeded"
    assert _page_kinds(db, job) == ["written", "interactive"]


def test_a_refused_schema_falls_back_to_tool_calling(api, db):
    def respond(kind, body):
        return default_answer(kind, body) if body.get("tools") else 400

    api.respond = respond

    assert _run_job(db).status == "succeeded"


@pytest.mark.parametrize(
    ("status", "own_key", "message"),
    [
        (401, True, "API key didn't work"),
        (401, False, "can't make courses right now"),
        (529, False, "busy right now"),
        (429, True, "busy right now"),
    ],
)
def test_api_failures_are_explained(api, db, status, own_key, message):
    api.respond = lambda kind, body: status
    config = (
        GenerationModelConfig(provider="anthropic", api_key="sk-user")
        if own_key
        else None
    )

    job = _run_job(db, model_config=config)

    assert job.status == "failed"
    assert message in job.error
    assert "sk-user" not in str(job.metrics)


def test_running_out_of_budget_keeps_the_lessons_already_written(api, db, monkeypatch):
    monkeypatch.setattr("app.agent.graph.MAX_PARALLEL_LESSONS", 1)
    # Each fake call counts 150 tokens: screening, plan, and two lessons fit.
    monkeypatch.setenv("COURSE_GEN_TOKEN_BUDGET_BASE", "600")
    monkeypatch.setenv("COURSE_GEN_TOKEN_BUDGET_PER_UNIT", "0")
    monkeypatch.setenv("COURSE_GEN_TOKEN_BUDGET_PER_LESSON", "0")
    api.respond = _answer_with(CoursePlan=plan_answer(1, 3))

    job = _run_job(db, lessons_per_unit=3)

    assert job.status == "succeeded"
    assert api.count("LessonContentWithGames") == 2


def test_sanitize_error_redacts_secret_values():
    message = "Provider rejected api key sk-secret-value with status 401"
    sanitized = _sanitize_error(message, secrets=["sk-secret-value"])

    assert "sk-secret-value" not in sanitized
    assert "[REDACTED]" in sanitized


def test_sanitize_error_ignores_empty_secret_inputs():
    message = "plain error"
    sanitized = _sanitize_error(message, secrets=["", "   "])

    assert sanitized == message


@pytest.mark.parametrize(
    ("policy", "schema"),
    [("none", "LessonContentWithGames"), ("python", "LessonContent")],
)
def test_only_courses_without_code_are_offered_the_games(api, db, policy, schema):
    api.respond = _answer_with(CoursePlan=plan_answer(code_practice_policy=policy))

    course_type = "general" if policy == "none" else "programming"
    assert _run_job(db, course_type=course_type).status == "succeeded"

    lessons = [body for kind, body in api.requests if kind.startswith("Lesson")]
    assert {kind for kind, _ in api.requests if kind.startswith("Lesson")} == {schema}
    offered = policy == "none"
    for body in lessons:
        assert ("spotMistake" in json.dumps(body["output_config"])) is offered
        assert ("spotMistake" in json.dumps(body["system"])) is offered
