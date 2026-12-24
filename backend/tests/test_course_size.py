"""Who decides how long a course is, and what that may cost."""

import pytest

from app.agent.budget import job_token_budget
from app.agent.nodes import fit_plan
from app.agent.prompts import course_plan_prompt
from app.agent.size import size_limits
from tests.factories import make_plan


def _size_line(num_units, lessons_per_unit) -> str:
    messages = course_plan_prompt(
        topic="Ice",
        audience="Anyone",
        num_units=num_units,
        lessons_per_unit=lessons_per_unit,
        course_type="general",
        language="auto",
        level="beginner",
        learning_goals=None,
        notes=None,
    )
    return messages[1].content.splitlines()[-1]


def _shape(plan) -> list[int]:
    return [len(unit.lessons) for unit in plan.units]


@pytest.mark.parametrize(
    ("asked", "limits"),
    [
        ((2, 5), (2, 5, 10)),
        ((10, None), (10, 3, 30)),
        ((None, 8), (3, 8, 24)),
        ((None, None), (4, 4, 9)),
    ],
)
def test_limits(asked, limits):
    assert size_limits(*asked) == limits


def test_the_model_is_told_who_decides():
    assert _size_line(2, 5) == (
        "Size: exactly 2 units, with exactly 5 lessons in each unit."
    )
    assert "exactly 10 units. You decide how many lessons" in _size_line(10, None)
    assert "exactly 8 lessons in each unit. You decide" in _size_line(None, 8)
    assert "you decide. Use at most 9 lessons in all" in _size_line(None, None)


def test_a_short_plan_is_kept_when_the_size_is_ours():
    assert _shape(fit_plan(make_plan(1, 2), None, None, "auto")) == [2]
    assert _shape(fit_plan(make_plan(2, 4), None, None, "auto")) == [4, 4]


def test_a_plan_that_is_too_long_is_cut():
    assert _shape(fit_plan(make_plan(9, 9), None, None, "auto")) == [4, 4, 1]
    assert _shape(fit_plan(make_plan(9, 9), 5, None, "auto")) == [3] * 5
    assert _shape(fit_plan(make_plan(9, 9), None, 6, "auto")) == [6] * 3
    assert _shape(fit_plan(make_plan(9, 9), 2, 2, "auto")) == [2, 2]


def test_the_budget_covers_the_most_we_would_write():
    assert job_token_budget(None, None) >= job_token_budget(3, 3)
    assert job_token_budget(None, None) < job_token_budget(4, 3)
    assert job_token_budget(5, None) == job_token_budget(5, 3)
