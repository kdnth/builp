![Builp](./docs/assets/docs-logo.png)

# builp

Write, generate, and work through courses consisting of written lessons, runnable code practice, and interactive activities.

Live at [builp.kdnth.co](https://builp.kdnth.co).

## Stack

- **Frontend**: React, TypeScript, Vite, Mantine
- **Backend**: FastAPI, SQLAlchemy, Alembic, Postgres
- **Auth**: Neon Auth
- **Course generation**: LangGraph, tiered Anthropic model routing. Plans to support other providers via API key are in the works.

## Project layout

```
frontend/   React app
backend/    FastAPI app, database, course generation
docs/       Design notes and plans
```

## Design

Courses are paperbacks on a dark shelf, and a lesson is an open book.

- Colors and type live in `frontend/src/index.css` and `frontend/src/theme.ts`. Only lesson pages follow the reader's light or dark choice (`features/layout/place.ts`).
- Covers are drawn in code (`features/books/coverArt.tsx`). The names must match `backend/app/covers.py`. The planning step picks one, and the author can change it.
- Favorites are rows in `displayed_courses`, private to each account.

## Course authors

Every course shows who made it. Names live in the `authors` table, one row per person, created the first time they open their shelf or make a course. It starts as their first name, and they can change it from any course they made. People whose verified email is in `ADMIN_EMAILS` get a check mark next to their name. See `backend/app/authors.py`.

## Writing courses with Claude

`.claude/skills/builp-course` teaches Claude to write a course file. Claude Code finds it by itself when it's opened in this repo. Everyone else downloads it from the upload page: the frontend build zips that same folder (`frontend/courseSkillPlugin.ts`), so there is only one copy. Netlify can skip a build when nothing in `frontend/` changed, so after a change to only the skill, check the download and start a deploy by hand if it's old.

The skill has its own checker so that it works on any computer. `backend/tests/test_course_skill.py` fails if that checker, or the format guide's examples, stop matching what the app accepts.

## Help chat

The chat on the Help page finds answers, it doesn't write them. A small model picks from the articles in `backend/app/help_articles.py`, and the API sends that text word for word, so the chat can't be used for anything else. It uses the same `ANTHROPIC_API_KEY` as free courses. Limits are in `backend/app/routers/help.py`.

When a feature changes, its article has to change too: see [Keeping help answers current](CONTRIBUTING.md#keeping-help-answers-current).


## Setup

You need:

- Node 20 or later
- Python 3.12 or later, and [uv](https://docs.astral.sh/uv/)
- A [Neon](https://neon.tech) project, with Neon Auth turned on
- An [Anthropic API key](https://console.anthropic.com), for the server-managed free generation credit path

### Backend

```bash
cd backend
cp .env.example .env
# fill in DATABASE_URL, NEON_AUTH_URL, ANTHROPIC_API_KEY
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

Details on the API, tests, and migrations: [backend/README.md](backend/README.md).

### Frontend

```bash
cd frontend
cp .env.example .env.local
# fill in VITE_NEON_AUTH_URL
npm install
npm run dev
```

Open http://localhost:5173.

### Auth configuration (Neon)

These auth flows depend on Neon Auth settings in your Neon project:

- Turn on **Sign-up with Email**.
- Turn on **Verify at Sign-up** (recommended for production).
- For verification links, configure a custom email provider. With Neon's shared
  provider, use verification codes.
- Add your app origins to trusted domains (for example `http://localhost:5173`
  and your production domain) so auth redirects are accepted.

Password reset is available when email authentication is enabled.

### Help reports

Anyone can write in, signed in or not, with the bug button at the top of
every page. It records the page. A page whose address doesn't say enough adds a
`data-report-detail` attribute (lessons do). Messages show up on `/reports`,
which refreshes itself.

- `ADMIN_EMAILS` (backend): comma-separated emails that can open `/reports`
  and whose courses show as verified.
  The person signs in with that email, and it has to be verified.
- `REPORTS_KEY` (backend, optional): lets a script or assistant use
  `/api/reports` by sending it in the `X-Reports-Key` header. At least 20
  random characters.
- `VITE_CONTACT_EMAIL` (frontend, optional): a public address to show on the
  Help page.

### Generation modes

Users can choose one of two generation paths when creating a course:

- **Free credit**: one course per rolling 24-hour window, using the server-managed Anthropic key. A failed generation gives the credit back, up to a limit.
- **Provider API key**: bypasses the daily free-credit limit by supplying your own `anthropic` API key. The key is used in-memory for that generation request only and is not written to the database or logs.

The author of a course can change anything in it with **Edit course**.

Default model tier maps and overrides are documented in `backend/README.md`.

## Roadmap

- Code practice support for more languages, not just JavaScript
- Code practice IDE improvements: type hints, tab indenting, custom test cases
- More interactive activity types

### Learning paths

An ordered list of courses with a title and a short note on why each one is there.

- Curated by the people who run builp to begin with. Anyone making their own can come later.
- The order is a suggestion. Nothing in a path is locked.
- A path points to courses and doesn't copy them, so a course can be in several paths.
- Progress comes from the lessons people have already finished, so earlier courses count.
- Finishing a course offers the next one in the path.

### Refreshers

A short set of activities picked at random from a course someone has finished.

- Uses the activities already in the course, so there is nothing new to write.
- People can take one whenever they like, and get an occasional prompt to.
- To decide: how often to prompt and where, whether code practice is included, and whether to save results. Saved results could bring back the activities people missed.

### Social

- Streaks for learning regularly. To decide: what counts as a day (a lesson, a refresher, or either) and whose time zone it follows.
- Public profiles that show what someone is learning and their trends over time. To decide: what is shown, and whether profiles are private until someone turns theirs on.
- More ways to see and share what other people are learning.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
