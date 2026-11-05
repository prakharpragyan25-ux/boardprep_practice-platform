# Backend

The API server. A small Next.js app that has only API routes (no pages). The website in `frontend/` forwards every `/api` call to it, so the secret keys never reach a browser.

```bash
cd backend
npm install
npm run dev       # http://localhost:4000
npm test          # tests for the admin key
npm run typecheck
```

Keys go in `backend/.env.local` (copy `.env.example`). They are secret.

## Where things are

```
src/app/api/     one file per URL, each calls a handler
src/functions/   the handlers: read the request, check who is asking, answer
src/services/    the real work (doubts, AI tutor, papers, syllabus matcher)
src/config/      the Supabase connection and the admin key rules
```

Open http://localhost:4000 to check the server is up. The full list of calls is in `docs/api.md`.
