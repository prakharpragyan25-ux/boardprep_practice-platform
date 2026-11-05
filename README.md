# BoardPrep

A board exam preparation platform for Class 10 and Class 12 students.

Students practise previous-year questions (PYQs), take timed mock tests, see their results by topic, and revise with cheat sheets and short videos. Login is by email OTP.

> **Status:** planning and setup. The documents and folder structure are in place. The app itself is not built yet.

## Features

**Students**
- Email OTP login
- Dashboard with question of the day, recent scores and topics to revise
- PYQs by class, subject, chapter, year and question type
- Timed mock tests with a question navigator, mark for review and auto-submit
- Results with marks, percentage, per-question review and topic-wise performance
- Revision sheets in several formats

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Frontend framework | Next.js (App Router) with React | Pages, routing and middleware in one framework |
| Language | TypeScript | Catches mistakes early, clearer data shapes |
| Styling | CSS variables (design tokens) | One place to change the colours and fonts |
| Auth | Supabase Auth, email OTP | Secure login without writing our own OTP code |
| Database | Supabase (PostgreSQL) with Row Level Security | The database itself decides who can see which rows |
| Backend logic | Server-side functions in `backend/` | Scoring and analytics stay away from the browser |
| Testing | Vitest and component tests | Scoring and access rules get automatic checks |
| Version control | Git and GitHub | Branches and pull requests for the team |

Exact versions, including the Node.js version, will be pinned in `frontend/package.json` when the app is created.

## Project structure

```
.
├── frontend/     Next.js app (owner: Bhargow)
│   ├── public/   static files, fonts, images
│   └── src/      app, components, features, lib, services, styles
├── backend/      server-side scoring and analytics (teammates)
├── database/     migrations, RLS policies, seeds, tests (teammates)
├── docs/         product, architecture, design and security documents
├── .env.example  names of the environment variables needed
└── README.md
```

## Documentation

Read these in order:

1. [Product requirements](docs/prd.md)
2. [Architecture](docs/architecture.md)
3. [Security](docs/security.md)
4. [Design](docs/design.md)
5. [Contributing](docs/CONTRIBUTING.md)
6. [API contract](docs/api.md)
7. [Database plan (10 steps)](docs/database-plan.md)

## Design

Dark theme by default. Colours are emerald (#27D68A family) for actions and progress, blue for links and the current item, copper for warnings, on a near-black blue page with pearl text. Full tokens are in [frontend/src/styles/tokens.css](frontend/src/styles/tokens.css) and [docs/design.md](docs/design.md). Headings use the Dx Brutalist font, and doodle illustrations sit in the background.

## Getting started

You need [Node.js](https://nodejs.org) 20 or newer (the LTS version). Nothing else.

```bash
git clone https://github.com/bhargow-x9/school-practice-platform.git
cd school-practice-platform
```

Then start the app:

- **Windows:** double-click `start.bat`
- **Mac or Linux:** run `bash start.sh`

Both launchers first run `database/migrate.mjs`, `policies.mjs` and `seed.mjs` (each SQL file runs once and is remembered). They need `DATABASE_URL` in a `.env` file at the project root; without it the database step is skipped and the app still starts. Set `SKIP_DB=1` to skip it on purpose.

The first start builds the real site (about a minute), then runs it fast. To work on the code with reload on every save, run `start.bat dev` (or `bash start.sh dev`).

The first run installs the packages (a few minutes), then opens the app in your browser at http://localhost:3000, or the next free port if 3000 is busy. Press Ctrl+C to stop. To do it by hand: `cd frontend`, `npm install`, `npm run dev`.

The app needs a database to sign in. Copy `.env.example` to `frontend/.env.local` and fill in your Supabase address and public key (see `docs/database-plan.md`); the real email codes come from Supabase. See also [frontend/README.md](frontend/README.md).
## Security basics

- The frontend only uses the Supabase `anon` key.
- The `service_role` key is used only on the server and is never committed.
- Row Level Security is on for every table.
- Answer keys are stored where students cannot read them.

Full rules are in [docs/security.md](docs/security.md).

## Team

| Person | Area |
|---|---|
| Bhargow | Frontend |
| Adicodes270 | Backend or database |
| Vaidikdevsen | Backend or database |

Work on a branch, open a pull request, and never push straight to `main`.


