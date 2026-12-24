#!/usr/bin/env python3
"""Check a builp course draft and write the file to upload.

    python finish_course.py draft.json [-o course.json]

Adds missing ids, runs each referenceSolution against its tests and removes
it. Needs only Python 3.9+, plus Node to run JavaScript solutions.

The app has the final say on what it accepts (backend/app/schemas/course.py).
backend/tests/test_course_skill.py checks that this agrees with it.
"""

import argparse
import copy
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

COVER_COLORS = {"yellow", "red", "green", "blue", "purple"}
COVER_ARTS = set(
    "loop grid nested dots lambda database network chip browser code graph "
    "coin bars shapes atom flask virus heart leaf paw moon globe speech music "
    "palette camera food ball column scales quill letter".split()
)
GAMES = {"scenario", "spotMistake", "estimate"}
COMMON = {"type", "id", "description", "explanation"}
MAX_PAGE_WORDS = 350
SOLUTION_TIMEOUT = 15


def _is_text(value):
    return isinstance(value, str) and bool(value.strip())


def _is_number(value):
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def _is_index(value, items):
    return (
        isinstance(value, int)
        and not isinstance(value, bool)
        and isinstance(items, list)
        and 0 <= value < len(items)
    )


def _is_one_of(value, names):
    return isinstance(value, str) and value in names


def _repeats(values):
    texts = [value.strip().lower() for value in values if isinstance(value, str)]
    return [text for text, count in Counter(texts).items() if count > 1]


class Checker:
    def __init__(self):
        self.errors = []
        self.suggestions = []

    def error(self, where, message):
        self.errors.append(f"{where}: {message}")

    def suggest(self, where, message):
        self.suggestions.append(f"{where}: {message}")

    # --- small checks, each True when the value can be used ---

    def obj(self, value, where):
        if isinstance(value, dict):
            return True
        self.error(where, "should be an object in { }")
        return False

    def text(self, holder, key, where):
        if _is_text(holder.get(key)):
            return True
        self.error(where, f"`{key}` is missing or empty")
        return False

    def optional_text(self, holder, keys, where):
        for key in keys:
            if holder.get(key) is not None and not isinstance(holder[key], str):
                self.error(where, f"`{key}` should be text")

    def number(self, holder, key, where, low=None):
        value = holder.get(key)
        if not _is_number(value):
            self.error(where, f"`{key}` should be a number")
            return False
        if low is not None and value < low:
            self.error(where, f"`{key}` can't be below {low}")
            return False
        return True

    def items(self, holder, key, where, low=1, high=None):
        value = holder.get(key)
        if not isinstance(value, list):
            self.error(where, f"`{key}` should be a list")
            return []
        if len(value) < low or (high is not None and len(value) > high):
            size = f"{low} to {high}" if high else f"at least {low}"
            self.error(where, f"`{key}` needs {size}, and has {len(value)}")
        return value

    def texts(self, holder, key, where, low=1, high=None):
        value = self.items(holder, key, where, low, high)
        if not all(_is_text(text) for text in value):
            self.error(where, f"everything in `{key}` should be text")
        for text in _repeats(value):
            self.error(where, f'`{key}` has "{text}" more than once')
        return value

    def unknown(self, holder, known, where):
        for key in sorted(set(holder) - known):
            self.error(where, f"`{key}` isn't a field here. Is it misspelled?")

    # --- the course, from the outside in ---

    def course(self, course):
        self.text(course, "title", "Course")
        # The app fills this in as "programming", which is wrong for most.
        if course.get("courseType") not in ("programming", "general"):
            self.error("Course", '`courseType` should be "programming" or "general"')
        self.unknown(
            course,
            {"id", "title", "courseType", "cover", "units", "forkedFromId"},
            "Course",
        )
        self.optional_text(course, ["forkedFromId"], "Course")
        cover = course.get("cover")
        if cover is not None and self.obj(cover, "Cover"):
            if not _is_one_of(cover.get("art"), COVER_ARTS):
                self.error("Cover", f"there's no drawing called {cover.get('art')!r}")
            if not _is_one_of(cover.get("color"), COVER_COLORS):
                self.error("Cover", f"there's no color called {cover.get('color')!r}")
        for number, unit in enumerate(self.items(course, "units", "Course"), 1):
            where = f"Unit {number}"
            if not self.obj(unit, where):
                continue
            self.text(unit, "title", where)
            self.unknown(unit, {"id", "title", "lessons"}, where)
            for index, lesson in enumerate(self.items(unit, "lessons", where), 1):
                self.lesson(lesson, f"Lesson {number}.{index}")

    def lesson(self, lesson, where):
        if not self.obj(lesson, where):
            return
        self.text(lesson, "title", where)
        self.unknown(lesson, {"id", "title", "pages"}, where)
        for number, page in enumerate(self.items(lesson, "pages", where), 1):
            self.page(page, f"{where}, page {number}")

    def page(self, page, where):
        if not self.obj(page, where):
            return
        kind = page.get("kind")
        key = {"written": "written", "interactive": "practice", "code": "practice"}
        if not isinstance(kind, str) or kind not in key:
            self.error(where, '`kind` should be "written", "interactive" or "code"')
            return
        self.unknown(page, {"kind", key[kind]}, where)
        body = page.get(key[kind])
        if not self.obj(body, f"{where}, `{key[kind]}`"):
            return
        self.text(body, "title", where)
        if kind == "written":
            self.text(body, "markdown", where)
            self.unknown(body, {"id", "title", "markdown"}, where)
        elif kind == "code":
            self.code(body, where)
        else:
            self.unknown(body, {"id", "title", "activities"}, where)
            for number, activity in enumerate(self.items(body, "activities", where), 1):
                self.activity(activity, f"{where}, activity {number}")

    def code(self, code, where):
        if code.get("type") == "component":
            # Not something to write by hand, but fine in a downloaded course.
            for key in ("starterFiles", "dependencies"):
                files = code.get(key)
                if not isinstance(files, dict) or not all(
                    isinstance(text, str) for text in files.values()
                ):
                    self.error(where, f"`{key}` should be names with text")
            return
        if code.get("type") != "function":
            self.error(where, '`type` should be "function"')
            return
        self.unknown(
            code,
            {
                "type",
                "id",
                "title",
                "language",
                "functionSignature",
                "description",
                "testSuite",
                "referenceSolution",
            },
            where,
        )
        if code.get("language") not in ("javascript", "python"):
            self.error(where, '`language` should be "javascript" or "python"')
        self.text(code, "description", where)
        if self.text(code, "functionSignature", where) and not re.fullmatch(
            r"[A-Za-z_$][\w$]*\(.*\)", code["functionSignature"].strip()
        ):
            self.error(where, "`functionSignature` should look like add(a, b)")
        for number, test in enumerate(self.items(code, "testSuite", where), 1):
            name = f"{where}, test {number}"
            if not self.obj(test, name):
                continue
            if not isinstance(test.get("input"), list):
                self.error(name, "`input` should be a list of arguments")
            if "expectedOutput" not in test:
                self.error(name, "`expectedOutput` is missing")
            self.unknown(test, {"input", "expectedOutput"}, name)
        self.optional_text(code, ["referenceSolution"], where)

    def activity(self, activity, where):
        if not self.obj(activity, where):
            return
        kind = activity.get("type")
        check = getattr(self, f"_{kind}", None) if _is_one_of(kind, FIELDS) else None
        if check is None:
            self.error(where, f"`type` should be one of: {', '.join(FIELDS)}")
            return
        self.unknown(activity, COMMON | FIELDS[kind], where)
        self.optional_text(activity, ["description", "explanation"], where)
        check(activity, where)

    def _scenario(self, activity, where):
        self.text(activity, "setup", where)
        for number, scene in enumerate(self.items(activity, "scenes", where, 1, 5), 1):
            name = f"{where}, scene {number}"
            if not self.obj(scene, name):
                continue
            self.text(scene, "text", name)
            self.unknown(scene, {"id", "text", "choices", "correctIndex"}, name)
            choices = self.items(scene, "choices", name, 2, 4)
            for index, choice in enumerate(choices, 1):
                if self.obj(choice, f"{name}, choice {index}"):
                    self.text(choice, "text", f"{name}, choice {index}")
                    self.text(choice, "outcome", f"{name}, choice {index}")
                    self.unknown(choice, {"text", "outcome"}, f"{name}, choice {index}")
            if _repeats([c.get("text") for c in choices if isinstance(c, dict)]):
                self.error(name, "two choices are the same")
            if not _is_index(scene.get("correctIndex"), choices):
                self.error(name, "`correctIndex` isn't one of the choices")

    def _spotMistake(self, activity, where):
        segments = self.texts(activity, "segments", where, 3, 8)
        self.text(activity, "correction", where)
        if not _is_index(activity.get("mistakeIndex"), segments):
            self.error(where, "`mistakeIndex` isn't one of the sentences")
        elif activity.get("correction") == segments[activity["mistakeIndex"]]:
            self.error(where, "`correction` is the same as the wrong sentence")

    def _estimate(self, activity, where):
        self.text(activity, "question", where)
        self.optional_text(activity, ["unit"], where)
        numbers = [
            self.number(activity, key, where) for key in ("min", "max", "answer")
        ]
        numbers += [
            self.number(activity, key, where, 0) for key in ("step", "tolerance")
        ]
        if not all(numbers):
            return
        low, high, step = activity["min"], activity["max"], activity["step"]
        answer, tolerance = activity["answer"], activity["tolerance"]
        if step == 0:
            self.error(where, "`step` has to be above 0")
        elif not low < answer < high:
            self.error(where, "`answer` has to be between `min` and `max`")
        elif step > high - low:
            self.error(where, "`step` is bigger than the slider")
        elif abs(low + round((answer - low) / step) * step - answer) > (
            tolerance + 1e-9
        ):
            self.error(where, "the slider steps over the answer")
        elif tolerance > (high - low) / 4:
            self.error(where, "`tolerance` is so wide that most guesses win")
        elif abs((low + high) / 2 - answer) <= tolerance:
            self.suggest(where, "the answer is in the middle of the slider")

    def _multipleChoice(self, activity, where):
        self.text(activity, "question", where)
        self.optional_text(activity, ["passage"], where)
        options = self.texts(activity, "options", where, 2)
        notes = activity.get("optionExplanations")
        if notes is not None and not (
            isinstance(notes, list) and all(isinstance(note, str) for note in notes)
        ):
            self.error(where, "`optionExplanations` should be a list of text")
        index = activity.get("correctIndex")
        if not _is_index(index, options):
            self.error(where, "`correctIndex` isn't one of the options")
        elif all(_is_text(option) for option in options):
            others = [len(o) for i, o in enumerate(options) if i != index]
            if others and len(options[index]) > max(others) * 1.4 + 8:
                self.suggest(where, "the right option is much longer than the rest")

    def _matching(self, activity, where):
        pairs = self.items(activity, "pairs", where, 2)
        for number, pair in enumerate(pairs, 1):
            if self.obj(pair, f"{where}, pair {number}"):
                self.text(pair, "term", f"{where}, pair {number}")
                self.text(pair, "definition", f"{where}, pair {number}")
                self.unknown(
                    pair, {"id", "term", "definition"}, f"{where}, pair {number}"
                )
        for key in ("term", "definition"):
            if _repeats([p.get(key) for p in pairs if isinstance(p, dict)]):
                self.error(where, f"two pairs have the same {key}")

    def _ordering(self, activity, where):
        self.text(activity, "basis", where)
        self.texts(activity, "items", where, 3, 8)

    def _categorize(self, activity, where):
        categories = self.texts(activity, "categories", where, 2, 4)
        items = self.items(activity, "items", where, 3, 8)
        used = set()
        for number, item in enumerate(items, 1):
            name = f"{where}, item {number}"
            if not self.obj(item, name):
                continue
            self.text(item, "text", name)
            self.unknown(item, {"id", "text", "category"}, name)
            if not _is_text(item.get("category")) or (
                item["category"] not in categories
            ):
                self.error(name, "`category` isn't one of the categories")
            else:
                used.add(item["category"])
        for category in categories:
            if _is_text(category) and category not in used:
                self.suggest(where, f'nothing belongs in "{category}"')

    def _numeric(self, activity, where):
        self.text(activity, "question", where)
        self.number(activity, "answer", where)
        if "tolerance" in activity:
            self.number(activity, "tolerance", where, 0)
        self.optional_text(activity, ["unit"], where)

    def _fillBlank(self, activity, where):
        blanks = self.items(activity, "blanks", where)
        for number, blank in enumerate(blanks, 1):
            name = f"{where}, blank {number}"
            if self.obj(blank, name):
                self.texts(blank, "accepted", name)
                if not _is_index(blank.get("position"), blanks):
                    self.error(name, "`position` isn't one of the blanks")
        if self.text(activity, "text", where):
            count = activity["text"].count("{{blank}}")
            if count != len(blanks):
                self.error(where, f"{count} blanks but {len(blanks)} answers")

    # --- what makes practice weak, once the shape is right ---

    def teaching(self, course):
        places = Counter()
        kinds_in_course = set()
        for u, unit in enumerate(course["units"], 1):
            for n, lesson in enumerate(unit["lessons"], 1):
                where = f"Lesson {u}.{n}"
                kinds = []
                for p, page in enumerate(lesson["pages"], 1):
                    if page["kind"] == "written":
                        words = len(page["written"]["markdown"].split())
                        if words > MAX_PAGE_WORDS:
                            self.suggest(
                                f"{where}, page {p}",
                                f"{words} words is a lot for one page",
                            )
                    elif page["kind"] == "interactive":
                        activities = page["practice"]["activities"]
                        for a, activity in enumerate(activities, 1):
                            kinds.append(activity["type"])
                            if not _is_text(activity.get("explanation")):
                                self.suggest(
                                    f"{where}, page {p}, activity {a}",
                                    "has no explanation",
                                )
                            if activity["type"] == "multipleChoice":
                                places[activity["correctIndex"]] += 1
                if not kinds and all(p["kind"] == "written" for p in lesson["pages"]):
                    self.suggest(where, "has nothing to practise")
                if len(kinds) >= 3 and len(set(kinds)) < 3:
                    self.suggest(where, "uses the same kinds of practice over and over")
                kinds_in_course.update(kinds)
        total = sum(places.values())
        if total >= 5 and max(places.values()) > total * 0.6:
            position = places.most_common(1)[0][0] + 1
            self.suggest(
                "Course",
                f"the right option is number {position} in {max(places.values())} "
                f"of {total} multiple choice questions",
            )
        if course["courseType"] == "general" and not kinds_in_course & GAMES:
            self.suggest("Course", "has no scenario, spotMistake or estimate")


FIELDS = {
    "scenario": {"setup", "scenes"},
    "spotMistake": {"segments", "mistakeIndex", "correction"},
    "estimate": {"question", "min", "max", "step", "answer", "tolerance", "unit"},
    "multipleChoice": {
        "question",
        "options",
        "correctIndex",
        "passage",
        "optionExplanations",
    },
    "matching": {"pairs"},
    "ordering": {"basis", "items"},
    "categorize": {"categories", "items"},
    "numeric": {"question", "answer", "tolerance", "unit"},
    "fillBlank": {"text", "blanks"},
}


# --- ids -------------------------------------------------------------------


def _things_with_ids(course):
    """Every object that needs an id, with the id to give it."""
    yield course, slug(course["title"])
    for u, unit in enumerate(course["units"], 1):
        yield unit, f"u{u}"
        for n, lesson in enumerate(unit["lessons"], 1):
            yield lesson, f"u{u}-l{n}"
            for p, page in enumerate(lesson["pages"], 1):
                name = f"u{u}-l{n}-p{p}"
                body = page["written" if page["kind"] == "written" else "practice"]
                yield body, name
                for a, activity in enumerate(body.get("activities", []), 1):
                    yield activity, f"{name}-a{a}"
                    # An ordering has items too, but they are plain text.
                    for key in ("pairs", "scenes", "items"):
                        for i, item in enumerate(activity.get(key, []), 1):
                            if isinstance(item, dict):
                                yield item, f"{name}-a{a}-{i}"


def add_ids(course):
    things = list(_things_with_ids(course))
    taken = {thing["id"] for thing, _ in things if _is_text(thing.get("id"))}
    for thing, name in things:
        if _is_text(thing.get("id")):
            continue
        candidate, number = name, 2
        while candidate in taken:
            candidate, number = f"{name}-{number}", number + 1
        taken.add(candidate)
        thing["id"] = candidate


def slug(title):
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:60] or "course"


# --- code practice ---------------------------------------------------------

_PYTHON_RUNNER = """
import json, sys
space = {}
exec(compile(sys.argv[1], "solution.py", "exec"), space)
answers = [space[sys.argv[2]](*case) for case in json.loads(sys.argv[3])]
print("\\n" + json.dumps(answers, allow_nan=False))
"""
_NODE_RUNNER = """
const [code, name, cases] = process.argv.slice(1)
const fn = new Function(code + '\\nreturn ' + name)()
;(async () => {
  const answers = []
  for (const input of JSON.parse(cases)) {
    const answer = await fn(...input)
    if (answer === undefined) throw new Error('it returned nothing')
    answers.push(answer)
  }
  console.log('\\n' + JSON.stringify(answers))
})().catch((error) => { console.error(String(error)); process.exit(1) })
"""


def _same(a, b):
    """Equal as JSON: 2.0 is 2, but true is not 1."""
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(map(_same, a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_same(a[key], b[key]) for key in a)
    return a == b


def run_solution(code):
    """(error, suggestion) from running referenceSolution against the tests."""
    solution = code.get("referenceSolution")
    if not _is_text(solution):
        return None, "has no `referenceSolution`, so its tests weren't run"
    if code["language"] == "python":
        command = [sys.executable, "-I", "-c", _PYTHON_RUNNER]
    else:
        node = shutil.which("node")
        if node is None:
            return None, "needs Node to run its tests, so they weren't run"
        command = [node, "-e", _NODE_RUNNER, "--"]
    name = code["functionSignature"].split("(")[0].strip()
    cases = json.dumps([test["input"] for test in code["testSuite"]])
    try:
        with tempfile.TemporaryDirectory() as folder:
            result = subprocess.run(
                [*command, solution, name, cases],
                capture_output=True,
                text=True,
                timeout=SOLUTION_TIMEOUT,
                cwd=folder,
            )
    except subprocess.TimeoutExpired:
        return "`referenceSolution` didn't finish", None
    if result.returncode != 0:
        last = (result.stderr.strip().splitlines() or ["it stopped"])[-1]
        return f"`referenceSolution` failed: {last}", None
    answers = json.loads(result.stdout.strip().splitlines()[-1])
    for number, test in enumerate(code["testSuite"], 1):
        answer = answers[number - 1]
        if not _same(answer, test["expectedOutput"]):
            return (
                f"test {number} expects {json.dumps(test['expectedOutput'])}, but "
                f"`referenceSolution` gives {json.dumps(answer)}",
                None,
            )
    return None, None


def _check_code(course, checker):
    for u, unit in enumerate(course["units"], 1):
        for n, lesson in enumerate(unit["lessons"], 1):
            for p, page in enumerate(lesson["pages"], 1):
                if page["kind"] != "code" or page["practice"]["type"] != "function":
                    continue
                where = f"Lesson {u}.{n}, page {p}"
                error, suggestion = run_solution(page["practice"])
                if error:
                    checker.error(where, error)
                if suggestion:
                    checker.suggest(where, suggestion)
                page["practice"].pop("referenceSolution", None)


def _use_pages(course):
    """Turn lessons from an older download, which had a reading and two lists
    of practice, into pages. The app reads them in the same order."""
    units = course.get("units")
    for unit in units if isinstance(units, list) else []:
        lessons = unit.get("lessons") if isinstance(unit, dict) else None
        for lesson in lessons if isinstance(lessons, list) else []:
            if not isinstance(lesson, dict):
                continue
            written = lesson.pop("writtenLesson", None)
            code = lesson.pop("codePractices", None) or []
            interactive = lesson.pop("interactivePractices", None) or []
            if lesson.get("pages") is None and written is not None:
                lesson["pages"] = [
                    {"kind": "written", "written": written},
                    *({"kind": "code", "practice": each} for each in code),
                    *(
                        {"kind": "interactive", "practice": each}
                        for each in interactive
                    ),
                ]


def finish(draft):
    """(course, errors, suggestions). The course is None when there are errors."""
    checker = Checker()
    if not checker.obj(draft, "Course"):
        return None, checker.errors, []
    course = copy.deepcopy(draft)
    _use_pages(course)
    checker.course(course)
    if checker.errors:
        return None, checker.errors, checker.suggestions
    checker.teaching(course)
    _check_code(course, checker)
    add_ids(course)
    return (
        None if checker.errors else course,
        checker.errors,
        checker.suggestions,
    )


def main():
    parser = argparse.ArgumentParser(description="Check a builp course draft.")
    parser.add_argument("draft", type=Path)
    parser.add_argument("-o", "--output", type=Path)
    args = parser.parse_args()

    try:
        draft = json.loads(args.draft.read_text(encoding="utf-8"))
    except OSError as error:
        sys.exit(f"Can't open the draft: {error}")
    except ValueError as error:
        sys.exit(f"The draft isn't valid JSON: {error}")

    course, errors, suggestions = finish(draft)
    for title, lines in (("Errors", errors), ("Suggestions", suggestions)):
        if lines:
            print(f"{title} ({len(lines)})")
            print("".join(f"  - {line}\n" for line in lines))
    if course is None:
        sys.exit("Not written. Fix the errors and run this again.")

    output = args.output or args.draft.with_name(f"{slug(course['title'])}.json")
    if output.resolve() == args.draft.resolve():
        output = output.with_name(f"{output.stem}-finished.json")
    output.write_text(
        json.dumps(course, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    lessons = sum(len(unit["lessons"]) for unit in course["units"])
    print(f"Ready to upload: {output} ({lessons} lessons)")


if __name__ == "__main__":
    main()
