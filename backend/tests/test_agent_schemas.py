"""Reading model output. Each shape here is one a model really sends."""

import json

import pytest
from anthropic import transform_schema
from pydantic import ValidationError

from app.agent.schemas import CoursePlan, LessonContent, LessonContentWithGames
from tests.fake_anthropic import code_practice_answer, lesson_answer, plan_answer

QUESTION = {
    "type": "multipleChoice",
    "question": "2 + 2?",
    "options": ["3", "4"],
    "correct_index": 1,
}


def _section(activities: object) -> dict:
    return {"title": "S", "markdown": "Text.", "activities": activities}


def _read_activities(activities: object) -> list:
    content = LessonContent.model_validate(
        lesson_answer(sections=[_section(activities)])
    )
    return content.sections[0].activities


def test_nested_lists_sent_as_json_strings_are_decoded():
    answer = lesson_answer(sections=json.dumps([_section(json.dumps([QUESTION]))]))

    content = LessonContent.model_validate(answer)

    assert content.sections[0].activities[0].question == "2 + 2?"


def test_plan_units_sent_as_a_json_string_are_decoded():
    answer = plan_answer(2, 2)
    answer["units"] = json.dumps(answer["units"])

    assert len(CoursePlan.model_validate(answer).units) == 2


def test_an_unreadable_activity_does_not_reject_the_lesson():
    broken = {"type": "ordering", "basis": "size", "items": ["only one"]}

    assert len(_read_activities([broken, QUESTION, "nonsense", None])) == 1


def test_a_missing_activity_type_is_worked_out_from_its_fields():
    untyped = {key: value for key, value in QUESTION.items() if key != "type"}

    assert _read_activities([untyped])[0].type == "multipleChoice"


def test_fill_in_the_blank_is_not_generated():
    fill_blank = {
        "type": "fillBlank",
        "text": "{{blank}}",
        "blanks": [{"accepted": ["x"]}],
    }

    assert _read_activities([fill_blank]) == []
    assert "fillBlank" not in json.dumps(LessonContent.model_json_schema())


def test_an_unreadable_code_practice_does_not_reject_the_lesson():
    content = LessonContent.model_validate(
        lesson_answer(code_practice={"title": "No tests"})
    )

    assert content.code_practice is None


def test_test_case_values_are_decoded_from_json():
    practice = code_practice_answer()
    practice["test_suite"] = [
        {"input": ["[1, 2]", '"hi"', "null"], "expected_output": '{"a": true}'}
    ]

    content = LessonContent.model_validate(lesson_answer(code_practice=practice))

    case = content.code_practice.test_suite[0]
    assert case.input == [[1, 2], "hi", None]
    assert case.expected_output == {"a": True}


def test_an_unknown_lesson_profile_falls_back():
    answer = plan_answer(1, 1)
    answer["units"][0]["lessons"][0]["profile"] = "poetic"

    assert CoursePlan.model_validate(answer).units[0].lessons[0].profile == "conceptual"


def test_a_lesson_without_sections_is_still_rejected():
    with pytest.raises(ValidationError):
        LessonContent.model_validate(lesson_answer(sections=[]))


@pytest.mark.parametrize("schema", [CoursePlan, LessonContent, LessonContentWithGames])
def test_schemas_only_use_what_structured_outputs_accepts(schema):
    """The API refuses oneOf, and an `allOf` or open object with it."""
    sent = json.dumps(transform_schema(schema))

    assert '"oneOf"' not in sent
    assert '"allOf"' not in sent
    assert '"additionalProperties": true' not in sent
