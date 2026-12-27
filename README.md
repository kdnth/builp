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

## Who can see a course

A new course is private: only its author and admins can open it, and to anyone else it looks like it doesn't exist. The author can open it to anyone with the link, which keeps it out of Explore, or make it public. When an admin makes someone else's course private it's locked, and only an admin can open it up again. Its author can still read and edit it, and can appeal from its page. The appeal arrives as a report. The rules live in `backend/app/access.py`. A route that takes a course id should get its course from there, so it can't skip the check.

## Admin page

`/admin` shows reports and new courses by day, every course with a button to change who can see it, and a few numbers. The API behind it is `backend/app/routers/admin.py`. People in `ADMIN_EMAILS` see the link in their menu.

## Writing courses with Claude

`.claude/skills/builp-course` teaches Claude to write a course file. Claude Code finds it by itself when it's opened in this repo. Everyone else downloads it from the upload page: the frontend build zips that same folder (`frontend/courseSkillPlugin.ts`), so there is only one copy. Netlify can skip a build when nothing in `frontend/` changed, so after a change to only the skill, check the download and start a deploy by hand if it's old.

The skill has its own checker so that it works on any computer. `backend/tests/test_course_skill.py` fails if that checker, or the format guide's examples, stop matching what the app accepts.

## Shared links

Messages, Slack and the like read a link's HTML without running the app, so an edge function adds the course's title, author and picture to the page (`frontend/src/lib/coursePreview.ts`). It needs `VITE_API_URL` to be available to Netlify functions as well as builds. Without it, links still work and just show no preview.

The pictures are one PNG per drawing and color, made from the cover drawings by the frontend build (`frontend/linkCardsPlugin.ts`). A course with a new cover points to a different file, and the Share button's link carries a `?v=` that changes with the title and cover, so apps don't reuse an old preview.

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
`data-report-detail` attribute (lessons do). Messages show up on `/admin`,
which refreshes itself.

- `ADMIN_EMAILS` (backend): comma-separated emails that can open `/admin`
  and every private course, and whose courses show as verified. They can also make as many courses as
  they like on our key, so only list people whose bill you're happy to pay.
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

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

All rights reserved. See [LICENSE](LICENSE). The course-writing skill is free to
use under [its own terms](.claude/skills/builp-course/LICENSE.txt).
