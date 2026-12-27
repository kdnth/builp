"""The builp-course skill has its own checker, so that it works on a computer
without this repo. These keep it, and the examples it gives, in step with what
the app accepts."""

import copy
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.covers import COVER_ARTS, COVER_COLORS
from app.schemas.course import Course, course_problems, ensure_unique_ids
from tests.test_starter_courses import FILES

SKILL = Path(__file__).parents[2] / ".claude" / "skills" / "builp-course"
SCRIPT = SKILL / "scripts" / "finish_course.py"

_spec = importlib.util.spec_from_file_location("finish_course", SCRIPT)
finish_course = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(finish_course)
finish = finish_course.finish


def _examples() -> tuple[dict, list[dict], dict]:
    text = (SKILL / "references" / "format.md").read_text("utf-8")
    course, *rest = [
        json.loads(block) for block in re.findall(r"```json\n(.*?)```", text, re.S)
    ]
    return course, rest[:-1], rest[-1]


def _full_course() -> dict:
    """The course in the format guide, holding every example from it."""
    course, activities, code_page = _examples()
    pages = course["units"][0]["lessons"][0]["pages"]
    pages[1]["practice"]["activities"] += activities
    pages.append(code_page)
    return course


def _app_accepts(course: dict) -> bool:
    try:
        return course_problems(Course.model_validate(course)) == []
    except ValidationError:
        return False


def test_the_guide_shows_every_kind_of_practice() -> None:
    _, activities, _ = _examples()
    offered = {activity["type"] for activity in activities}
    # The app still reads fillBlank, but new courses don't use it.
    assert offered == set(finish_course.FIELDS) - {"fillBlank"}
    schema = json.dumps(Course.model_json_schema())
    for kind in finish_course.FIELDS:
        assert f'"const": "{kind}"' in schema


def test_the_guide_and_the_script_know_every_cover() -> None:
    guide = (SKILL / "references" / "format.md").read_text("utf-8")
    assert finish_course.COVER_ARTS == set(COVER_ARTS)
    assert finish_course.COVER_COLORS == set(COVER_COLORS)
    for name in (*COVER_ARTS, *COVER_COLORS):
        assert re.search(rf"\b{name}\b", guide)


def test_the_examples_make_a_course_the_app_accepts(client) -> None:
    course, errors, _ = finish(_full_course())

    assert errors == []
    assert "referenceSolution" not in json.dumps(course)
    checked = Course.model_validate(course)
    before = checked.model_dump()
    assert ensure_unique_ids(checked).model_dump() == before
    assert client.post("/api/courses", json=course).status_code == 201


@pytest.mark.parametrize("path", FILES, ids=lambda path: path.stem)
def test_finished_courses_pass_unchanged(path) -> None:
    course = json.loads(path.read_text("utf-8"))["course"]
    assert finish(course)[:2] == (course, [])


def test_a_downloaded_course_can_be_changed(client, sample_course) -> None:
    created = client.post("/api/courses", json=sample_course).json()
    # What frontend/src/lib/downloadCourseJson.ts leaves out.
    for key in (
        "owner_user_id",
        "author",
        "tags",
        "saved",
        "visibility",
        "visibility_locked",
        "can_set_visibility",
    ):
        created.pop(key)

    course, errors, _ = finish(created)

    assert errors == []
    lesson, before = course["units"][0]["lessons"][0], sample_course["units"][0]
    assert lesson["id"] == before["lessons"][0]["id"]
    assert _app_accepts(course)


def _changes(value: object, path: tuple = ()):
    """Every place in the course, each with the ways someone could break it."""
    if path:
        for wrong in (None, "", " ", [], {}, "words", -1, 0, 99, 0.5, True, [1], [""]):
            yield path, wrong
        yield path, ...
    children = (
        value.items()
        if isinstance(value, dict)
        else enumerate(value)
        if isinstance(value, list)
        else ()
    )
    for key, child in children:
        yield from _changes(child, (*path, key))


def test_nothing_the_script_passes_is_refused_by_the_app(monkeypatch) -> None:
    monkeypatch.setattr(finish_course, "run_solution", lambda code: (None, None))
    original = _full_course()
    passed = 0
    for path, wrong in _changes(original):
        draft = copy.deepcopy(original)
        holder = draft
        for key in path[:-1]:
            holder = holder[key]
        if wrong is ...:
            del holder[path[-1]]
        else:
            holder[path[-1]] = wrong
        course, errors, _ = finish(draft)
        if not errors:
            passed += 1
            assert _app_accepts(course), (path, wrong)
    assert passed > 0


@pytest.mark.parametrize(
    ("language", "solution", "problem"),
    [
        ("python", "def total(n):\n    return len(n)", "test 1 expects 6"),
        ("python", "def total(n):\n    return 1 / 0", "ZeroDivisionError"),
        ("python", "def other(n):\n    return 0", "failed"),
        ("javascript", "function total(n) { return n.length }", "test 1 expects 6"),
        ("javascript", "function total(n) { throw new Error('no') }", "no"),
        (
            "javascript",
            "async function total(n) { return n.reduce((a, b) => a + b, 0) }",
            None,
        ),
    ],
)
def test_solutions_are_run(language, solution, problem) -> None:
    *_, page = _examples()
    code = {**page["practice"], "language": language, "referenceSolution": solution}
    error, _ = finish_course.run_solution(code)
    if problem is None:
        assert error is None
    else:
        assert problem in error


def test_a_solution_that_never_ends_is_stopped(monkeypatch) -> None:
    monkeypatch.setattr(finish_course, "SOLUTION_TIMEOUT", 0.5)
    *_, page = _examples()
    code = {**page["practice"], "referenceSolution": "while True: pass"}
    assert finish_course.run_solution(code)[0] == "`referenceSolution` didn't finish"


def test_the_command_writes_the_file_only_when_it_is_right(tmp_path) -> None:
    def run(draft: dict) -> subprocess.CompletedProcess:
        (tmp_path / "draft.json").write_text(json.dumps(draft))
        return subprocess.run(
            [sys.executable, str(SCRIPT), str(tmp_path / "draft.json")],
            capture_output=True,
            text=True,
        )

    draft = _full_course()
    broken = copy.deepcopy(draft)
    broken["units"][0]["lessons"][0]["pages"][1]["practice"]["activities"][0][
        "correct_index"
    ] = 1
    result = run(broken)
    assert result.returncode == 1
    assert "Lesson 1.1, page 2, activity 1: `correct_index`" in result.stdout
    assert [file.name for file in tmp_path.iterdir()] == ["draft.json"]

    result = run(draft)
    assert result.returncode == 0, result.stdout
    [written] = [f for f in tmp_path.iterdir() if f.name != "draft.json"]
    assert _app_accepts(json.loads(written.read_text()))
