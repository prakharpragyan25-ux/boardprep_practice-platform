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

BoardPrep opens like an app, in the style of PW's Study screen.

- Full-screen splash, then sign-in (or straight into the app if already signed in)
- Email and 6-digit code login, logout
- Study screen: streak and XP, class picker, practice cards, tests for you, question of the day, weak topics
- Questions with class, subject, chapter and type filters
- Mock and revision tests with timer, question navigator, mark for review, submit confirmation, auto-submit
- A test left unfinished is saved and offered back in a Resume bar
- My results list and a full result page with topic scores
- Sidebar on large screens, bottom tab bar on phones
- Teacher dashboard (placeholder) and role redirects
## Demo mode (temporary)

Until Supabase is connected, login is a demo. No email is sent: the code is shown on screen. An email containing "teacher" opens the teacher view. All questions are sample questions, and results are stored in this browser only. This code is in `src/lib/auth.ts`, `src/lib/store.ts` and `src/data/content.ts`, and will be replaced by Supabase and the backend.

## Folders

- `src/app`: pages and routes
- `src/components`: shared UI (app shell, test runner, test list, question of the day)
- `src/lib`: types, scoring, demo auth, demo storage
- `src/data`: sample content
- `src/styles`: design tokens and global CSS (colours live only in `tokens.css`)

Only the Supabase anon key is allowed in this folder. See `docs/security.md`.