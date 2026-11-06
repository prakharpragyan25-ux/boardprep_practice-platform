# BoardPrep

A board exam practice app for Class 10 and Class 12 students. Students practise with previous-year papers, take timed mock tests, revise from cheat sheets and short videos, ask doubts, and ask an AI tutor. Sign-in is by an email code, using the list of students that their school uploads.

## Run it (one double-click)

1. Install **Node.js 20 or newer** from https://nodejs.org (the LTS version).
2. Double-click **`start.bat`** (Windows) or run `bash start.sh` (Mac and Linux).

The first run installs every package, creates the two key files, builds the site and opens it in your browser. Later runs only install what changed. Use `start.bat dev` for developer mode, which reloads on every save.

After the first run, open the two `.env.local` files it created and fill in your keys (each file explains its own keys):

| File | What goes in it | Secret? |
|---|---|---|
| `frontend/.env.local` | the Supabase address and public key | no, it is public |
| `backend/.env.local` | the Supabase service key, the Gemini key, the admin key, the database address | **yes, never share it** |

Without keys the site still opens, but sign-in says it is not connected.

## How it fits together

```
 Browser ──►  frontend/   the website: pages, design, animations     http://localhost:3000
                 │  forwards every /api call
                 ▼
              backend/    the API server: doubts, AI tutor, papers,  http://localhost:4000
                 │        admin key (its own small Next.js app)
                 ▼
              Supabase    database, email sign-in, file storage
              (database/ holds the SQL that builds it)
```

The browser only ever talks to the website. The website passes `/api` calls on to the backend, so there is nothing to configure in the browser and the secret keys never leave the server.

## Folders

| Folder | What it is |
|---|---|
| `frontend/` | The website. Next.js, React, TypeScript, plain CSS. `src/app` pages, `src/components` pieces, `src/lib` helpers, `src/styles` design. |
| `backend/` | The API server. Next.js with API routes only. `src/app/api` routes, `src/functions` request handlers, `src/services` the real work, `src/config` keys and the Supabase connection. |
| `database/` | SQL migrations for Supabase and the script that runs them (`npm run migrate`). |
| `docs/` | Product, architecture, security, API and contributing notes. |
| `start.bat`, `start.sh` | The one-time setup and launcher. |

Both launchers first run `database/migrate.mjs`, `policies.mjs` and `seed.mjs` (each SQL file runs once and is remembered). They need `DATABASE_URL` in a `.env` file at the project root; without it the database step is skipped and the app still starts. Set `SKIP_DB=1` to skip it on purpose.

The first start builds the real site (about a minute), then runs it fast. To work on the code with reload on every save, run `start.bat dev` (or `bash start.sh dev`).

- Sign in with an email code (no password)
- Previous-year papers in year folders, opened as a PDF
- Timed mock tests with a question list, mark for review and a result with topic scores
- Revision cheat sheets and short videos by subject
- Doubts: write a question and a teacher answers it
- Ask AI anywhere: a floating button, or highlight text on a page and tap "Ask AI about this"
- Streak, XP and a question of the day

Admins sign in with the admin key (typed in the email box) and answer doubts on the Admin screen.

## Safe by design

- Only the public Supabase key is in the website. The service key lives in `backend/.env.local` and nowhere else.
- Every database table has Row Level Security on, so the database itself decides who can read what.
- Sign-in codes are made and checked by Supabase, never by our own code.
- The admin key must be at least 16 characters, is checked on the server, and wrong tries are limited. The short `009` shortcut only works on your own computer and opens screens, never real data.

More in [docs/security.md](docs/security.md).

## Learn more

1. [Product requirements](docs/prd.md)
2. [Architecture](docs/architecture.md)
3. [Security](docs/security.md)
4. [API](docs/api.md)
5. [Working together](docs/CONTRIBUTING.md)
6. [How GSAP is used](docs/gsap-report.md)

## Everyday commands

```bash
npm run dev         # inside frontend/ or backend/: developer mode (the backend uses port 4000)
npm run typecheck   # inside frontend/ or backend/: check the TypeScript
npm test            # inside backend/: tests for the admin key
npm run migrate     # inside database/: run the SQL migrations on Supabase
```
