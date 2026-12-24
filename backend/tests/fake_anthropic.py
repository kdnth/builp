"""A local stand-in for the Anthropic Messages API.

Generation's failures have come from the gap between what the API returns
and what the code expects, so these tests go over real HTTP, through the
real client, instead of patching the model.

Run it by hand to click through generation without an API key:

    uv run python -m tests.fake_anthropic 9912
    ANTHROPIC_BASE_URL=http://127.0.0.1:9912 ANTHROPIC_API_KEY=fake \
        uv run fastapi dev app/main.py
"""

import json
import sys
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock

# A responder returns the answer as a dict, raw text to send as is, or an
# int to fail with that HTTP status.
Answer = dict | str | int
Responder = Callable[[str, dict], Answer]


def lesson_answer(**overrides) -> dict:
    answer = {
        "sections": [
            {
                "title": "The idea",
                "markdown": "Ice floats because it is **less dense** than water.",
                "activities": [
                    {
                        "type": "multipleChoice",
                        "passage": "",
                        "question": "Why does ice float?",
                        "options": ["It is colder", "It is less dense"],
                        "correct_index": 1,
                        "explanation": "Density decides what floats.",
                    }
                ],
            }
        ],
        "code_practice": None,
    }
    return {**answer, **overrides}


def code_practice_answer(*, broken: bool = False) -> dict:
    return {
        "title": "Add",
        "function_signature": "add(a, b)",
        "description": "Add two numbers.",
        "reference_solution": "function add(a, b) { return a + b }",
        "test_suite": [
            {"input": ["1", "2"], "expected_output": "4" if broken else "3"}
        ],
    }


def plan_answer(num_units: int = 1, num_lessons: int = 2, **overrides) -> dict:
    answer = {
        "title": "A Course",
        "audience": "Beginners.",
        "units": [
            {
                "title": f"Unit {unit}",
                "goal": "Learn a thing.",
                "lessons": [
                    {
                        "title": f"Lesson {unit}.{lesson}",
                        "goal": "Explain a thing.",
                        "profile": "conceptual",
                        "include_code_practice": False,
                    }
                    for lesson in range(1, num_lessons + 1)
                ],
            }
            for unit in range(1, num_units + 1)
        ],
        "glossary": [{"term": "density", "definition": "mass per volume"}],
        "conventions": "",
        "code_practice_policy": "none",
    }
    return {**answer, **overrides}


def default_answer(kind: str, body: dict) -> Answer:
    if kind == "ScreeningDecision":
        return {"allowed": True, "category": "none", "reason": ""}
    if kind == "CoursePlan":
        return plan_answer()
    if kind in ("LessonContent", "LessonContentWithGames"):
        return lesson_answer()
    if kind == "HelpMatch":
        return {"about_builp": True, "articles": ["practice_types"]}
    return code_practice_answer()


def _kind(body: dict) -> str:
    output_format = (body.get("output_config") or {}).get("format")
    if output_format:
        return output_format["schema"]["title"]
    return body["tools"][0]["name"]


class FakeAnthropic:
    def __init__(self, port: int = 0):
        self.respond: Responder = default_answer
        self.requests: list[tuple[str, dict]] = []
        self._lock = Lock()
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                kind = _kind(body)
                with fake._lock:
                    fake.requests.append((kind, body))
                    answer = fake.respond(kind, body)
                self._send(*_response(answer, body))

            def _send(self, status: int, payload: dict) -> None:
                data = json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def log_message(self, *args: object) -> None:
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"

    def count(self, kind: str) -> int:
        return sum(1 for seen, _ in self.requests if seen == kind)


def _response(answer: Answer, body: dict) -> tuple[int, dict]:
    if isinstance(answer, int):
        message = {
            400: "output_config.format.schema: schema is too complex",
            401: "invalid x-api-key",
        }.get(answer, "error")
        return answer, {"type": "error", "error": {"type": "error", "message": message}}

    if body.get("tools"):
        content = {
            "type": "tool_use",
            "id": "toolu_1",
            "name": body["tools"][0]["name"],
            "input": answer,
        }
    else:
        text = answer if isinstance(answer, str) else json.dumps(answer)
        content = {"type": "text", "text": text}
    return 200, {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "model": body["model"],
        "content": [content],
        "stop_reason": "end_turn",
        "stop_sequence": None,
        "usage": {
            "input_tokens": 100,
            "output_tokens": 50,
            "cache_read_input_tokens": 1000,
            "cache_creation_input_tokens": 0,
        },
    }


if __name__ == "__main__":
    fake = FakeAnthropic(int(sys.argv[1]) if len(sys.argv) > 1 else 9912)
    print(f"Fake Anthropic API on {fake.url}")
    fake.server.serve_forever()
