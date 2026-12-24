"""Deterministic checks on generated content. No model call.

An activity that cannot work (an answer key that points at no option, an
item in a category that does not exist) is dropped. What is left is a
judgement call, and that belongs to the course's author, who can edit the
course.
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from app.agent.schemas import (
    MAX_LESSON_ACTIVITIES,
    MAX_LESSON_SECTIONS,
    GeneratedActivity,
    GeneratedFunctionPractice,
    GeneratedNumericActivity,
    LessonContent,
)
from app.schemas.course import CodeLanguage, estimate_problem


def _function_name(signature: str) -> str:
    match = re.match(r"^\s*([a-zA-Z_$][\w$]*)\s*\(", signature)
    return match.group(1) if match else signature.strip()


_NODE_CHECK_TEMPLATE = """
const referenceSolution = %(reference_solution)s;
const functionName = %(function_name)s;
const testCases = %(test_cases)s;

let fn;
try {
  fn = new Function(referenceSolution + "\\nreturn " + functionName + ";")();
} catch (err) {
  const parseProblem = "reference solution does not parse: " + err.message;
  console.log(JSON.stringify({ ok: false, problem: parseProblem }));
  process.exit(0);
}

// Key order does not matter, as in the app (compareOutput.ts).
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value).sort().map((key) => [key, canonical(value[key])])
  );
}

function encode(value) {
  const json = JSON.stringify(value);
  return json === undefined ? json : JSON.stringify(canonical(JSON.parse(json)));
}

(async () => {
const mismatches = [];
for (const [index, testCase] of testCases.entries()) {
  try {
    const actual = await fn(...testCase.input);
    const args = JSON.stringify(testCase.input).slice(1, -1);
    const expected = JSON.stringify(testCase.expected_output);
    if (encode(actual) !== encode(testCase.expected_output)) {
      mismatches.push(
        "test " + index + ": " + functionName + "(" + args + ") returned " +
        JSON.stringify(actual) + ", expected " + expected
      );
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    mismatches.push("test " + index + " threw: " + reason);
  }
}

if (mismatches.length > 0) {
  const joined = mismatches.join("; ");
  const problem = "reference solution fails its own test suite: " + joined;
  console.log(JSON.stringify({ ok: false, problem }));
} else {
  console.log(JSON.stringify({ ok: true }));
}
})();
"""


_PYTHON_CHECK_TEMPLATE = """
import json

reference_solution = %(reference_solution)s
function_name = %(function_name)s
test_cases = json.loads(%(test_cases)s)


def report(ok, problem=None):
    print()
    print(json.dumps({"ok": ok, "problem": problem}))
    raise SystemExit(0)


def canonical(value):
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, (list, tuple)):
        return [canonical(item) for item in value]
    if isinstance(value, dict):
        return {key: canonical(item) for key, item in value.items()}
    return value


def encode(value):
    return json.dumps(
        canonical(value),
        separators=(",", ":"),
        ensure_ascii=False,
        allow_nan=False,
        sort_keys=True,
    )


namespace = {"__name__": "__main__"}
try:
    exec(compile(reference_solution, "<solution>", "exec"), namespace)
except SyntaxError as exc:
    report(False, f"reference solution does not parse: {exc}")
except Exception as exc:
    report(False, f"reference solution raised on load: {type(exc).__name__}: {exc}")

fn = namespace.get(function_name)
if not callable(fn):
    report(False, f"reference solution does not define a function {function_name}")

mismatches = []
for index, case in enumerate(test_cases):
    call = f"{function_name}({json.dumps(case['input'])[1:-1]})"
    try:
        actual = fn(*case["input"])
    except Exception as exc:
        mismatches.append(f"test {index} raised {type(exc).__name__}: {exc}")
        continue
    try:
        actual_json = encode(actual)
    except (TypeError, ValueError):
        mismatches.append(
            f"test {index}: {call} returned {actual!r}, which is not JSON "
            "serializable (return a number, string, bool, None, list, or dict)"
        )
        continue
    expected_json = encode(case["expected_output"])
    if actual_json != expected_json:
        mismatches.append(
            f"test {index}: {call} returned {actual_json}, expected {expected_json}"
        )

if mismatches:
    report(
        False, "reference solution fails its own test suite: " + "; ".join(mismatches)
    )
report(True)
"""

CHECK_TIMEOUT_SECONDS = 5


def _run_check_script(command: list[str], script: str, suffix: str) -> str | None:
    with tempfile.NamedTemporaryFile("w", suffix=suffix, delete=False) as f:
        f.write(script)
        script_path = f.name

    try:
        result = subprocess.run(
            [*command, script_path],
            capture_output=True,
            text=True,
            timeout=CHECK_TIMEOUT_SECONDS,
            env={"PATH": os.environ.get("PATH", "")},
        )
    except FileNotFoundError:
        return (
            f"the {command[0]} runtime is not installed on the server, so the "
            "reference solution could not be checked"
        )
    except subprocess.TimeoutExpired:
        return "reference solution timed out (possible infinite loop)"
    finally:
        Path(script_path).unlink(missing_ok=True)

    if result.returncode != 0:
        return f"reference solution crashed: {result.stderr.strip()[:500]}"

    lines = result.stdout.strip().splitlines()
    try:
        outcome = json.loads(lines[-1])
    except (IndexError, json.JSONDecodeError):
        return f"could not parse check output: {result.stdout[:500]}"

    return None if outcome.get("ok") else outcome.get("problem", "unknown problem")


def check_function_practice_consistency(
    practice: GeneratedFunctionPractice, *, language: CodeLanguage
) -> str | None:
    """Run `practice.reference_solution` against `practice.test_suite` in a
    Node or Python subprocess. Returns None if it passes its own tests, or a
    problem description otherwise.

    A code practice whose own reference solution can't pass its test suite
    means the test suite is wrong, since a correct implementation should
    exist by construction. Worth catching before a lesson ships.
    """
    function_name = _function_name(practice.function_signature)
    test_cases = [
        {"input": tc.input, "expected_output": tc.expected_output}
        for tc in practice.test_suite
    ]

    if language == "python":
        script = _PYTHON_CHECK_TEMPLATE % {
            "reference_solution": repr(practice.reference_solution),
            "function_name": repr(function_name),
            "test_cases": repr(json.dumps(test_cases)),
        }
        return _run_check_script([sys.executable, "-I"], script, ".py")

    script = _NODE_CHECK_TEMPLATE % {
        "reference_solution": json.dumps(practice.reference_solution),
        "function_name": json.dumps(function_name),
        "test_cases": json.dumps(test_cases),
    }
    return _run_check_script(["node"], script, ".js")


_NUMERIC_CHECK_TEMPLATE = """
import json
import math

expression = %(expression)s
answer = %(answer)s
tolerance = %(tolerance)s

SAFE = {"__builtins__": {}, "math": math, "abs": abs, "round": round}


def report(ok, problem=None):
    print()
    print(json.dumps({"ok": ok, "problem": problem}))
    raise SystemExit(0)


try:
    value = eval(expression, SAFE)
except Exception as exc:
    report(False, f"answer_expression failed: {type(exc).__name__}: {exc}")

try:
    value = float(value)
except (TypeError, ValueError):
    report(False, f"answer_expression returned {value!r}, which is not a number")

if abs(value - answer) <= max(tolerance, 1e-9):
    report(True)

report(
    False,
    f"answer_expression computes {value}, but answer says {answer} "
    f"(tolerance {tolerance})",
)
"""


def check_numeric_consistency(activity: GeneratedNumericActivity) -> str | None:
    """Run the model's own expression and compare it with the answer it wrote.

    This is what the reference solution check does for code: the number is
    verified by running something, not by trusting the model twice.
    """
    script = _NUMERIC_CHECK_TEMPLATE % {
        "expression": repr(activity.answer_expression),
        "answer": repr(float(activity.answer)),
        "tolerance": repr(float(activity.tolerance)),
    }
    return _run_check_script([sys.executable, "-I"], script, ".py")


def _has_duplicates(values: list[str]) -> bool:
    normalized = [value.strip().casefold() for value in values]
    return len(set(normalized)) != len(normalized)


def activity_problem(activity: GeneratedActivity) -> str | None:
    """Why a learner could not answer this activity correctly, or None."""
    if activity.type == "multipleChoice":
        if not activity.question.strip():
            return "the question is empty"
        if not all(option.strip() for option in activity.options):
            return "an option is empty"
        if not 0 <= activity.correct_index < len(activity.options):
            return "correct_index is out of range"
        if _has_duplicates(activity.options):
            return "two options are the same"
    elif activity.type == "matching":
        if not all(p.term.strip() and p.definition.strip() for p in activity.pairs):
            return "a term or definition is empty"
        if _has_duplicates([pair.term for pair in activity.pairs]):
            return "two terms are the same"
        if _has_duplicates([pair.definition for pair in activity.pairs]):
            return "two definitions are the same"
    elif activity.type == "ordering":
        if not all(item.strip() for item in activity.items):
            return "an item is empty"
        if _has_duplicates(activity.items):
            return "two items are the same"
    elif activity.type == "categorize":
        if not all(item.text.strip() for item in activity.items):
            return "an item is empty"
        if _has_duplicates(activity.categories):
            return "two categories are the same"
        used = {item.category for item in activity.items}
        if used != set(activity.categories):
            return "the items and the categories do not match"
    elif activity.type == "numeric":
        if not activity.question.strip():
            return "the question is empty"
        return check_numeric_consistency(activity)
    elif activity.type == "scenario":
        if not activity.setup.strip():
            return "the setup is empty"
        for scene in activity.scenes:
            texts = [choice.text for choice in scene.choices]
            outcomes = [choice.outcome for choice in scene.choices]
            if not all(text.strip() for text in [scene.text, *texts, *outcomes]):
                return "part of a scene is empty"
            if _has_duplicates(texts):
                return "two choices are the same"
            if not 0 <= scene.correct_index < len(scene.choices):
                return "correct_index is out of range"
    elif activity.type == "spotMistake":
        if not all(segment.strip() for segment in activity.segments):
            return "a sentence is empty"
        if not 0 <= activity.mistake_index < len(activity.segments):
            return "mistake_index is out of range"
        if not activity.correction.strip():
            return "the correction is empty"
        if _has_duplicates(
            [activity.segments[activity.mistake_index], activity.correction]
        ):
            return "the correction is the same as the mistake"
    elif activity.type == "estimate":
        if not activity.question.strip():
            return "the question is empty"
        if activity.slider_step <= 0:
            return "slider_step is not above zero"
        width = activity.slider_max - activity.slider_min
        if activity.tolerance > width / 4:
            return "almost any guess would count as right"
        return estimate_problem(
            low=activity.slider_min,
            high=activity.slider_max,
            step=activity.slider_step,
            answer=activity.answer,
            tolerance=activity.tolerance,
        )
    return None


def clean_lesson_content(content: LessonContent) -> tuple[LessonContent, list[str]]:
    """Trim to the lesson limits and drop activities that cannot work.
    Returns the cleaned lesson and what was dropped, for the metrics."""
    dropped: list[str] = []
    remaining = MAX_LESSON_ACTIVITIES
    sections = []
    for section in content.sections[:MAX_LESSON_SECTIONS]:
        kept: list[GeneratedActivity] = []
        for activity in section.activities:
            if len(kept) == remaining:
                break
            problem = activity_problem(activity)
            if problem:
                dropped.append(f"{activity.type}: {problem}")
            else:
                kept.append(activity)
        remaining -= len(kept)
        sections.append(section.model_copy(update={"activities": kept}))
    return content.model_copy(update={"sections": sections}), dropped
