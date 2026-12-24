# Contributing

## Setup

See the [README](README.md) for local setup.

## Before you open a PR

Backend:

```bash
cd backend
uv run pytest
uv run ruff check .
uv run ruff format .
```

Frontend:

```bash
cd frontend
npx tsc -b --noEmit
npm run lint
npm test
```

Both must pass clean.

## Conventions

- Backend: Python 3.12+, type hints throughout, Pydantic for every request
  and response shape.
- Frontend: TypeScript strict mode, Mantine for UI, Zod for client-side
  validation of uploaded course files.
- Course JSON is validated independently on both ends:
  `frontend/src/schemas/course.ts` and `backend/app/schemas/course.py`.
  Keep them in sync if you change the course shape, along with the format guide
  and checker in `.claude/skills/builp-course`.
- Schema changes go through an Alembic migration
  (`uv run alembic revision --autogenerate -m "..."`). Read the generated
  migration before running it.
- Anything a person using builp would notice (a new feature, a limit, a
  renamed button, a new kind of practice) needs its help answer updated in the
  same PR. See [Keeping help answers current](#keeping-help-answers-current).
- New backend behavior needs a test. `backend/tests/` mirrors `backend/app/`.

## Keeping help answers current

The help chat can only say what is written in `backend/app/help_articles.py`.
It has no other knowledge of the app, so an old article is a wrong answer.

When you change a feature:

1. Search that file for the feature and for any button text you renamed. Quote
   buttons exactly as they appear on screen.
2. Fix `answer`, and `covers` if people would now ask about it in other words.
   `covers` helps the model choose the article and is never shown.
3. For something new, add an article. `link` adds a button to a page, and
   `starter=True` offers the question before anyone types. Keep starters to
   four or so.
4. Removing a feature? Remove its article too.
5. Quoting a number that lives in code? Check it in
   `test_articles_agree_with_the_app` in `backend/tests/test_help.py`.

Write answers the way you'd tell a friend: short, plain, and no technical terms.

## Commits and PRs

- Keep commits focused. Good rule of thumb: one logical change per commit.
- Explain why a change was made, not just what changed.
- Open a PR against `main`. Link an issue if one exists.

## Reporting bugs

Open an issue. Include steps to reproduce and what you expected instead.
