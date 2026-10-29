# Frontend

Next.js 16, React 19 and TypeScript. Owner: Bhargow.

## Run it

You need Node.js 20 or newer (built with Node 24).

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. Other commands: `npm run build` (production build) and `npm run typecheck`.

## What works now

- Intro page, sign in with email and a 6-digit code, logout
- Student dashboard, question bank with filters, mock and revision tests
- Timed test screen: timer, question navigator, mark for review, submit confirmation, auto-submit
- Results with marks, topic scores and revision hints
- Teacher dashboard (placeholder), role redirects

## Demo mode (temporary)

Until Supabase is connected, login is a demo. No email is sent: the code is shown on screen. An email containing "teacher" opens the teacher view. All questions are sample questions, and results are stored in this browser only. This code is in `src/lib/auth.ts`, `src/lib/store.ts` and `src/data/content.ts`, and will be replaced by Supabase and the backend.

## Folders

- `src/app`: pages and routes
- `src/components`: shared UI (app shell, test runner, test list, question of the day)
- `src/lib`: types, scoring, demo auth, demo storage
- `src/data`: sample content
- `src/styles`: design tokens and global CSS (colours live only in `tokens.css`)

Only the Supabase anon key is allowed in this folder. See `docs/security.md`.