"""What the model is told about code it can and can't have a learner run."""

import pytest

from app.agent.prompts import course_plan_prompt, lesson_content_prompt
from tests.factories import make_plan


def _plan_request(**changes) -> str:
    values = {
        "topic": "Goroutines in Go",
        "audience": "a",
        "num_units": None,
        "lessons_per_unit": None,
        "course_type": "programming",
        "language": "none",
        "level": "beginner",
        "learning_goals": None,
        "notes": None,
        **changes,
    }
    return str(course_plan_prompt(**values)[-1].content)


def _lesson_request(policy: str, profile: str) -> str:
    plan = make_plan(1, 1, code_practice_policy=policy)
    plan.units[0].lessons[0].profile = profile
    messages = lesson_content_prompt(
        plan=plan, unit_index=0, lesson_index=0, reading_style="single"
    )
    return str(messages[-1].content)


def test_a_language_we_cannot_run_is_planned_around_reading_code():
    request = _plan_request()

    assert "code_practice_policy to 'none'" in request
    assert "cannot run code here" in request


def test_a_general_course_without_code_is_not_told_about_programming():
    assert "cannot run code here" not in _plan_request(course_type="general")


@pytest.mark.parametrize(
    ("policy", "profile", "read_only"),
    [
        ("none", "programming", True),
        ("none", "conceptual", False),
        ("python", "programming", False),
    ],
)
def test_only_lessons_whose_code_cannot_run_are_read_only(policy, profile, read_only):
    request = _lesson_request(policy, profile)

    assert ("cannot run code here" in request) is read_only
    assert ("runnable" in request) is (profile == "programming" and not read_only)
