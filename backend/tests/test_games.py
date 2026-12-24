"""The story, find-the-mistake, and guessing games, from model to stored course."""

import pytest

from app.agent.assemble import assemble_lesson
from app.agent.checks import activity_problem, clean_lesson_content
from app.agent.schemas import _GAME_ADAPTER, LessonContentWithGames
from app.schemas.course import (
    Course,
    EstimateActivity,
    ScenarioActivity,
    SpotMistakeActivity,
)

SCENARIO = {
    "type": "scenario",
    "setup": "You are walking your dog.",
    "scenes": [
        {
            "text": "She freezes and stares.",
            "choices": [
                {"text": "Pull her along", "outcome": "She growls."},
                {"text": "Give her space", "outcome": "She relaxes."},
            ],
            "correct_index": 1,
        }
    ],
    "explanation": "Stillness is a warning.",
}
MISTAKE = {
    "type": "spotMistake",
    "segments": ["Ice floats.", "Ice is denser than water.", "Water expands."],
    "mistake_index": 1,
    "correction": "Ice is less dense than water.",
    "explanation": "",
}
ESTIMATE = {
    "type": "estimate",
    "question": "How many bones does an adult have?",
    "slider_min": 50,
    "slider_max": 500,
    "slider_step": 5,
    "answer": 206,
    "tolerance": 20,
    "unit": "bones",
    "explanation": "",
}


def _lesson(activities: list[dict]) -> LessonContentWithGames:
    return LessonContentWithGames.model_validate(
        {
            "sections": [
                {"title": "Part", "markdown": "Text.", "activities": activities}
            ],
            "code_practice": None,
        }
    )


def _scene(**changes) -> dict:
    return {**SCENARIO, "scenes": [{**SCENARIO["scenes"][0], **changes}]}


def test_the_games_reach_the_course(client, sample_course):
    content, dropped = clean_lesson_content(_lesson([SCENARIO, MISTAKE, ESTIMATE]))
    assert dropped == []

    lesson = assemble_lesson("Lesson", content, "javascript")
    story, mistake, estimate = lesson.pages[-1].practice.activities
    assert isinstance(story, ScenarioActivity)
    assert story.scenes[0].choices[1].outcome == "She relaxes."
    assert isinstance(mistake, SpotMistakeActivity)
    assert mistake.correction == "Ice is less dense than water."
    assert isinstance(estimate, EstimateActivity)
    assert (estimate.min, estimate.max, estimate.unit) == (50, 500, "bones")

    sample_course["units"][0]["lessons"] = [lesson.model_dump(mode="json")]
    created = client.post("/api/courses", json=sample_course)
    assert created.status_code == 201
    assert Course.model_validate(created.json()).units[0].lessons[0] == lesson


@pytest.mark.parametrize("activity", [SCENARIO, MISTAKE, ESTIMATE])
def test_a_forgotten_type_is_worked_out(activity):
    untyped = {key: value for key, value in activity.items() if key != "type"}
    content = _lesson([untyped])
    assert content.sections[0].activities[0].type == activity["type"]


@pytest.mark.parametrize(
    "activity",
    [
        _scene(correct_index=2),
        _scene(text=" "),
        _scene(
            choices=[
                {"text": "Wait", "outcome": "a"},
                {"text": "wait", "outcome": "b"},
            ]
        ),
        {**MISTAKE, "mistake_index": 3},
        {**MISTAKE, "correction": "Ice is denser than water."},
        {**ESTIMATE, "answer": 600},
        {**ESTIMATE, "answer": 50},
        {**ESTIMATE, "slider_step": 0},
        {**ESTIMATE, "slider_step": 100, "tolerance": 1},
        {**ESTIMATE, "tolerance": 200},
    ],
)
def test_a_game_nobody_could_win_is_dropped(activity):
    assert activity_problem(_GAME_ADAPTER.validate_python(activity))


@pytest.mark.parametrize(
    ("activity", "problem"),
    [
        (
            {
                "type": "spotMistake",
                "segments": ["a", "b", "c"],
                "mistakeIndex": 5,
                "correction": "d",
            },
            "the mistake is not one of the sentences",
        ),
        (
            {
                "type": "estimate",
                "question": "?",
                "min": 0,
                "max": 10,
                "step": 1,
                "answer": 11,
                "tolerance": 1,
            },
            "not between the two ends",
        ),
        (
            {
                "type": "scenario",
                "setup": "You wait.",
                "scenes": [
                    {
                        "id": "s",
                        "text": "?",
                        "choices": [{"text": "a", "outcome": "b"}] * 2,
                        "correctIndex": 2,
                    }
                ],
            },
            "scene 1",
        ),
    ],
)
def test_an_author_cannot_save_an_impossible_game(
    client, sample_course, activity, problem
):
    practice = sample_course["units"][0]["lessons"][0]["interactivePractices"][0]
    practice["activities"] = [{"id": "x", **activity}]
    response = client.post("/api/courses", json=sample_course)
    assert response.status_code == 422
    assert problem in response.json()["detail"]
