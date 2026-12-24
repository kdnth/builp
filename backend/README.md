# Course Builder API

FastAPI backend for the course builder app. Stores courses and per-user
lesson progress in Postgres (Neon in production, SQLite for local dev if
you don't set `DATABASE_URL`).

## Setup

```bash
cd backend
cp .env.example .env   # fill in DATABASE_URL once you have a Neon project
uv sync
uv run alembic upgrade head
```

## Run the server

```bash
uv run uvicorn app.main:app --reload --port 8000
```

Docs at http://localhost:8000/docs.

## Load the sample course

The frontend ships a sample course at
`frontend/src/data/courses/course-01.json`. Load it into the database with:

```bash
uv run python scripts/seed_courses.py
```

## Tests

```bash
uv run pytest
```

Tests run against an in-memory SQLite database and a fake authenticated
user, so they don't need `DATABASE_URL` or real Neon Auth credentials set.

## Lint and format

```bash
uv run ruff check .
uv run ruff format .
```

## Migrations

Schema changes go through Alembic. After changing a model in `app/models.py`:

```bash
uv run alembic revision --autogenerate -m "describe the change"
uv run alembic upgrade head
```

Always read the generated migration before running it. Autogenerate is a
starting point, not a guarantee.

### Starter courses

`content/` holds hand-written courses. A migration adds each one once, for the
verified author, so later edits and deletes in the app stick. Changing a file
does not change a course that is already live. To add another, write it with
the `builp-course` skill, put it in `content/` as `{"tags": [], "course": {}}`,
and copy `a7d2e5b9c310_add_first_general_courses.py` with a new
course id. Tests check that every file is one the app would accept.

## API shape

- `GET /api/courses?q=&tag=` - list courses (id, title, unit/lesson count, tags, owner). No auth. `q` matches the title, `tag` filters to an exact tag.
- `GET /api/courses/{course_id}` - full course document plus tags and owner. No auth.
- `POST /api/courses` - create a course from a full course JSON document. Requires auth. The server assigns the id.
- `PUT /api/courses/{course_id}` - replace a course's content. Requires auth. Only the course's author can call this. Lessons that keep their id keep learners' progress.
- `PATCH /api/courses/{course_id}/tags` - replace a course's tags. Requires auth. Only the course's author can call this.
- `DELETE /api/courses/{course_id}` - delete a course. Requires auth. Only the course's author can call this. Returns `204 No Content`.
- `GET /api/courses/{course_id}/progress` - the signed-in user's completed lesson ids for a course. Requires auth.
- `POST /api/courses/{course_id}/progress/lessons/{lesson_id}/complete` - mark a lesson complete for the signed-in user. Requires auth. Safe to call more than once.
- `POST /api/generation-jobs` - start generating a course with AI. Requires auth. Returns immediately with a job id; runs as a background task. Supports two modes:
  - `generation_mode=free_credit` (default): server-managed provider key, one course per rolling 24-hour window per user, no limit for admins (see "The daily free credit").
  - `generation_mode=provider_api_key`: user supplies `provider` (`anthropic`) and `provider_api_key`, and this bypasses the free-credit rate limit.
- `GET /api/generation-jobs/{job_id}` - poll a generation job's status. Requires auth. Returns the new course's id once it succeeds.

Course documents are validated against `app/schemas/course.py`, which
mirrors `frontend/src/schemas/course.ts` field for field. The backend never
trusts frontend validation. It checks again on every upload. Tags and
authorship are stored separately from the course document itself, so they
never need a schema migration on the frontend side.

## AI course generation

`app/agent/` holds the course-writing pipeline:

1. **Screen** the topic (one `fast` call).
2. **Plan** the whole course: units, lessons, glossary (one `standard` call).
3. **Write** every lesson in parallel (one `standard` call each).
4. **Assemble**: code adds the ids and builds the course document.

A course of 3 units with 3 lessons takes 11 calls. When the author leaves the
size to us, the plan step picks it, within the limits in `app/agent/size.py`.
With both left open that is at most 5 units of 4 lessons, or 22 calls. There is no model review
step. Quality problems are the author's to fix in the course editor.

What code does instead of a reviewer, all of it free:

- The API holds each answer to its schema while it writes
  (`with_structured_output(method="json_schema")`). Reading is tolerant on
  top of that: one unreadable activity is dropped, not the lesson
  (`app/agent/schemas.py`).
- An activity that cannot work, such as an answer key that points at no
  option or a number its own formula does not produce, is dropped
  (`app/agent/checks.py`).
- A code practice must pass its own tests with its own solution. If it does
  not, the practice alone is asked for once more, then left out.
- An answer that cannot be read at all is asked for once more.
- A lesson that still fails becomes a placeholder the author can fill in.
  The job fails only when more than half of the lessons do.

### When a job fails

The user sees a plain sentence that says what they can do. It never holds
the cause. For the cause, search the logs for `GENERATION_FAILED` (job id,
stage, error type, and traceback), or query the job row:

```sql
select id, created_at, metrics -> 'error' from generation_jobs
where status = 'failed' order by created_at desc;
```

`generation_stage_metrics` has one row per step, with its token counts, the
errors it recovered from, and what it dropped.

### The daily free credit

- A running job and a finished course use the credit. A failed or refused
  job does not.
- Attempts that make no course still cost money, so free generation pauses
  after 3 failed or 10 refused jobs in 24 hours
  (`_MAX_FREE_ATTEMPTS` in `app/routers/generation.py`).
- Jobs on the user's own key never count.

### Provider support and key handling

- Free-credit mode uses the server-managed Anthropic key (`ANTHROPIC_API_KEY`).
- Provider-key mode currently supports `anthropic` only.
- User-supplied keys are passed to the background generation task in memory
  only; they are never written to database rows or persisted in logs.

### Models

Defaults, from `app/agent/llm.py`: `fast=claude-haiku-4-5`,
`standard=claude-sonnet-5`, and `help=claude-haiku-4-5` for the help chat.
Override them without code changes via
`COURSE_GEN_MODEL_<PROVIDER>_<TIER>` (for example
`COURSE_GEN_MODEL_ANTHROPIC_STANDARD=claude-sonnet-5`).

### Token budget (cost safety net)

Every job gets a token ceiling sized from what it asked for
(`app/agent/budget.py`): `base + per_unit * num_units + per_lesson *
num_units * lessons_per_unit`, using the limits in `size.py` for a size left
to us. Once it is spent, no further call starts;
lessons already written are kept. Override the allowances with:

- `COURSE_GEN_TOKEN_BUDGET_BASE` (default 40,000)
- `COURSE_GEN_TOKEN_BUDGET_PER_UNIT` (default 2,000)
- `COURSE_GEN_TOKEN_BUDGET_PER_LESSON` (default 40,000)

### Try it without an API key

`tests/fake_anthropic.py` is a local stand-in for the Anthropic API. The
tests use it, and it can serve the whole app:

```bash
uv run python -m tests.fake_anthropic 9912
ANTHROPIC_BASE_URL=http://127.0.0.1:9912 ANTHROPIC_API_KEY=fake \
  uv run uvicorn app.main:app --reload --port 8000
```

## Auth

Auth checks for Neon Auth (built on Better Auth, tokens signed with EdDSA /
Ed25519). See `app/auth.py`. Until `NEON_AUTH_URL` (or `NEON_AUTH_JWKS_URL`)
is set in `.env`, every auth-protected route returns `503 Auth is not set up
on the server yet.` instead of trying to verify a token.
