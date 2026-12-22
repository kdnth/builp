"""Fan-out, ordering, and what happens when lessons fail. No model."""

import time

import pytest

from app.agent.graph import build_graph, run_generation
from app.agent.nodes import fit_plan
from tests.factories import make_lesson_content, make_plan


class RecordingReporter:
    def __init__(self):
        self.stages, self.totals, self.completed, self.metrics = [], [], 0, []

    def stage(self, stage):
        self.stages.append(stage)

    def set_lessons_total(self, total):
        self.totals.append(total)

    def lesson_completed(self):
        self.completed += 1

    def record_stage(self, metrics):
        self.metrics.append(metrics)


def _run(lesson_fn, *, units=2, lessons=2, **kwargs):
    reporter = RecordingReporter()
    course = run_generation(
        topic="t",
        audience="a",
        num_units=units,
        lessons_per_unit=lessons,
        progress=reporter,
        metrics=reporter,
        graph=build_graph(
            plan_fn=lambda **_: make_plan(units, lessons), lesson_fn=lesson_fn
        ),
        **kwargs,
    )
    return course, reporter


def _good_lesson(**_):
    return make_lesson_content()


def test_lessons_keep_their_order_whichever_finishes_first():
    def lesson_fn(*, unit_index, lesson_index, **_):
        time.sleep(0.03 * (4 - unit_index * 2 - lesson_index))
        return make_lesson_content()

    course, reporter = _run(lesson_fn)

    titles = [lesson.title for unit in course.units for lesson in unit.lessons]
    assert titles == ["Lesson 1.1", "Lesson 1.2", "Lesson 2.1", "Lesson 2.2"]
    assert reporter.stages == ["lessons", "assembling"]
    assert reporter.totals == [4]
    assert reporter.completed == 4
    assert [m.stage for m in reporter.metrics] == ["plan"] + ["lesson"] * 4


def test_the_course_type_is_kept():
    course, _ = _run(_good_lesson, course_type="general", language="auto")

    assert course.courseType == "general"


def test_every_id_in_a_generated_course_is_unique():
    course, _ = _run(_good_lesson)

    lessons = [lesson for unit in course.units for lesson in unit.lessons]
    ids = [course.id, *(u.id for u in course.units), *(x.id for x in lessons)]
    assert len(set(ids)) == len(ids)


def test_one_failed_lesson_does_not_lose_the_course():
    def lesson_fn(*, unit_index, lesson_index, **_):
        if (unit_index, lesson_index) == (0, 1):
            raise ValueError("bad output")
        return make_lesson_content()

    course, reporter = _run(lesson_fn)

    placeholder = course.units[0].lessons[1]
    assert placeholder.title == "Lesson 1.2"
    assert "We couldn't write this lesson" in placeholder.pages[0].written.markdown
    assert [m.passed for m in reporter.metrics].count(False) == 1


def test_a_course_with_mostly_failed_lessons_fails():
    def lesson_fn(*, unit_index, lesson_index, **_):
        if (unit_index, lesson_index) != (0, 0):
            raise ValueError("bad output")
        return make_lesson_content()

    with pytest.raises(ValueError, match="bad output"):
        _run(lesson_fn)


def test_a_plan_is_held_to_the_requested_size_and_language():
    plan = make_plan(4, 5, code_practice_policy="python")

    fitted = fit_plan(plan, 2, 3, "none")

    assert [len(unit.lessons) for unit in fitted.units] == [3, 3]
    assert fitted.code_practice_policy == "none"
    assert fit_plan(plan, 2, 3, "auto").code_practice_policy == "python"
