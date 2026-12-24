import pytest

from app.agent.checks import (
    activity_problem,
    check_function_practice_consistency,
    clean_lesson_content,
)
from app.agent.schemas import GeneratedFunctionPractice, GeneratedTestCase
from tests.factories import make_lesson_content


def _practice(reference_solution: str, cases: list[tuple[list[object], object]]):
    return GeneratedFunctionPractice(
        title="Add",
        function_signature="add(a, b)",
        description="Add two numbers.",
        reference_solution=reference_solution,
        test_suite=[
            GeneratedTestCase(input=inp, expected_output=out) for inp, out in cases
        ],
    )


def test_function_practice_consistency_passes_for_correct_solution():
    practice = _practice(
        "function add(a, b) { return a + b }", [([1, 2], 3), ([5, 5], 10)]
    )
    assert check_function_practice_consistency(practice, language="javascript") is None


def test_function_practice_consistency_catches_wrong_expected_output():
    practice = _practice(
        "function add(a, b) { return a + b }", [([1, 2], 999), ([5, 5], 10)]
    )
    problem = check_function_practice_consistency(practice, language="javascript")
    assert problem is not None
    assert "fails its own test suite" in problem


def test_function_practice_consistency_catches_syntax_error():
    practice = _practice(
        "function add(a, b { return a + b }", [([1, 2], 3), ([5, 5], 10)]
    )
    problem = check_function_practice_consistency(practice, language="javascript")
    assert problem is not None
    assert "does not parse" in problem


def _python_practice(
    reference_solution: str,
    cases: list[tuple[list[object], object]],
    function_signature: str = "add(a, b)",
):
    return GeneratedFunctionPractice(
        title="Practice",
        function_signature=function_signature,
        description="A practice.",
        reference_solution=reference_solution,
        test_suite=[
            GeneratedTestCase(input=inp, expected_output=out) for inp, out in cases
        ],
    )


def test_python_consistency_passes_for_correct_solution():
    practice = _python_practice(
        "def add(a, b):\n    return a + b", [([1, 2], 3), ([5, 5], 10)]
    )
    assert check_function_practice_consistency(practice, language="python") is None


def test_python_consistency_catches_wrong_expected_output():
    practice = _python_practice(
        "def add(a, b):\n    return a + b", [([1, 2], 999), ([5, 5], 10)]
    )
    problem = check_function_practice_consistency(practice, language="python")
    assert problem is not None
    assert "fails its own test suite" in problem
    assert "add(1, 2) returned 3, expected 999" in problem


def test_python_consistency_catches_syntax_error():
    practice = _python_practice(
        "def add(a, b)\n    return a + b", [([1, 2], 3), ([5, 5], 10)]
    )
    problem = check_function_practice_consistency(practice, language="python")
    assert problem is not None
    assert "does not parse" in problem


def test_python_consistency_catches_missing_function():
    practice = _python_practice(
        "def plus(a, b):\n    return a + b", [([1, 2], 3), ([5, 5], 10)]
    )
    problem = check_function_practice_consistency(practice, language="python")
    assert problem is not None
    assert "does not define a function add" in problem


def test_python_consistency_compares_like_the_browser_runner():
    practice = _python_practice(
        "def stats(values):\n"
        "    print('debug output', values)\n"
        "    return {'mean': sum(values) / len(values), 'pair': (1, 2)}",
        [
            ([[1, 2, 3]], {"mean": 2, "pair": [1, 2]}),
            ([[1, 2]], {"mean": 1.5, "pair": [1, 2]}),
        ],
        function_signature="stats(values)",
    )
    assert check_function_practice_consistency(practice, language="python") is None


def test_python_consistency_catches_sets():
    returns_set = _python_practice(
        "def f():\n    return {1, 2}",
        [([], [1, 2]), ([], [1, 2])],
        function_signature="f()",
    )
    problem = check_function_practice_consistency(returns_set, language="python")
    assert problem is not None
    assert "not JSON serializable" in problem


def test_python_consistency_times_out_on_infinite_loop(monkeypatch):
    monkeypatch.setattr("app.agent.checks.CHECK_TIMEOUT_SECONDS", 1)
    practice = _python_practice(
        "def add(a, b):\n    while True:\n        pass", [([1, 2], 3), ([5, 5], 10)]
    )
    problem = check_function_practice_consistency(practice, language="python")
    assert problem is not None
    assert "timed out" in problem


def test_consistency_check_does_not_expose_server_environment(monkeypatch):
    monkeypatch.setenv("CHECK_TEST_SECRET", "do-not-leak")
    practice = _python_practice(
        "import os\ndef add(a, b):\n    return os.environ.get('CHECK_TEST_SECRET')",
        [([1, 2], None), ([5, 5], None)],
    )
    assert check_function_practice_consistency(practice, language="python") is None


def test_a_missing_runtime_fails_instead_of_passing_silently():
    from app.agent.checks import _run_check_script

    problem = _run_check_script(["definitely-not-a-real-runtime"], "print(1)", ".py")
    assert problem is not None
    assert "not installed on the server" in problem


MULTIPLE_CHOICE = {
    "type": "multipleChoice",
    "question": "2 + 2?",
    "options": ["3", "4"],
    "correct_index": 1,
}
MATCHING = {
    "type": "matching",
    "pairs": [{"term": "a", "definition": "1"}, {"term": "b", "definition": "2"}],
}
ORDERING = {"type": "ordering", "basis": "size", "items": ["1", "2", "3"]}
CATEGORIZE = {
    "type": "categorize",
    "categories": ["even", "odd"],
    "items": [
        {"text": "1", "category": "odd"},
        {"text": "2", "category": "even"},
        {"text": "3", "category": "odd"},
    ],
}
NUMERIC = {
    "type": "numeric",
    "question": "10% of 50?",
    "answer": 5,
    "answer_expression": "50 * 0.1",
}


def _activity(base: dict, **overrides):
    content = make_lesson_content(activities=[{**base, **overrides}])
    return content.sections[0].activities[0]


@pytest.mark.parametrize(
    "base", [MULTIPLE_CHOICE, MATCHING, ORDERING, CATEGORIZE, NUMERIC]
)
def test_a_good_activity_has_no_problem(base):
    assert activity_problem(_activity(base)) is None


@pytest.mark.parametrize(
    ("base", "overrides", "problem"),
    [
        (MULTIPLE_CHOICE, {"correct_index": 2}, "out of range"),
        (MULTIPLE_CHOICE, {"options": ["Four", "four "]}, "options are the same"),
        (MULTIPLE_CHOICE, {"options": ["4", " "]}, "option is empty"),
        (
            MATCHING,
            {
                "pairs": [
                    {"term": "a", "definition": "1"},
                    {"term": "A", "definition": "2"},
                ]
            },
            "terms are the same",
        ),
        (ORDERING, {"items": ["1", "2", "2"]}, "items are the same"),
        (CATEGORIZE, {"categories": ["even", "prime"]}, "do not match"),
        (CATEGORIZE, {"categories": ["even", "odd", "zero"]}, "do not match"),
        (NUMERIC, {"answer": 6}, "computes 5.0"),
        (NUMERIC, {"answer_expression": "open('x')"}, "failed"),
    ],
)
def test_an_activity_that_cannot_work_is_named(base, overrides, problem):
    assert problem in activity_problem(_activity(base, **overrides))


def test_a_broken_activity_is_dropped_and_the_lesson_is_kept():
    content = make_lesson_content(
        activities=[MULTIPLE_CHOICE, {**MULTIPLE_CHOICE, "correct_index": 9}, ORDERING]
    )

    cleaned, dropped = clean_lesson_content(content)

    assert [a.type for a in cleaned.sections[0].activities] == [
        "multipleChoice",
        "ordering",
    ]
    assert dropped == ["multipleChoice: correct_index is out of range"]


def test_an_overlong_lesson_is_trimmed_instead_of_rejected():
    sections = [
        {"title": f"S{i}", "markdown": "Text.", "activities": [ORDERING] * 3}
        for i in range(6)
    ]

    cleaned, _ = clean_lesson_content(make_lesson_content(sections=sections))

    assert [len(section.activities) for section in cleaned.sections] == [3, 3, 2, 0]


def test_a_javascript_solution_may_return_a_promise():
    solution = "async function add(a, b) { return a + b }"
    good = _practice(solution, [([1, 2], 3), ([5, 5], 10)])
    assert check_function_practice_consistency(good, language="javascript") is None

    bad = _practice(solution, [([1, 2], 4), ([5, 5], 10)])
    problem = check_function_practice_consistency(bad, language="javascript")
    assert problem is not None
    assert "returned 3, expected 4" in problem


@pytest.mark.parametrize(
    ("language", "solution"),
    [
        ("javascript", "function add(a, b) { return { x: a, y: [{ p: a, q: b }] } }"),
        ("python", "def add(a, b):\n    return {'x': a, 'y': [{'p': a, 'q': b}]}"),
    ],
)
def test_the_order_of_keys_does_not_matter(language, solution):
    practice = _practice(
        solution,
        [
            ([1, 2], {"y": [{"q": 2, "p": 1}], "x": 1}),
            ([3, 4], {"y": [{"q": 4, "p": 3}], "x": 3}),
        ],
    )
    assert check_function_practice_consistency(practice, language=language) is None
