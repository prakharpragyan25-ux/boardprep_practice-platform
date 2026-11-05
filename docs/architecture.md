# BoardPrep: Architecture

## 1. Three parts

```
Browser ──► frontend/ (website, port 3000) ──/api──► backend/ (API server, port 4000) ──► Supabase
```

| Part | Technology | Job |
|---|---|---|
| `frontend/` | Next.js, React, TypeScript, CSS | What students see. Reads the public Supabase key. Forwards `/api` calls to the backend (see `frontend/next.config.ts`). |
| `backend/` | Next.js (API routes only), TypeScript | Everything that needs a secret: the Supabase service key, the Gemini key, the admin key. |
| Supabase | Postgres, Auth, Storage | Data, email sign-in and the private papers bucket. SQL is in `database/`. |

Why two servers: the website can be shown to anyone, but the keys that can read every student's data must never be in code that is sent to a browser. Keeping them in a separate server makes that easy to see and easy to keep true.

## 2. Backend layout

```
backend/src/
  app/api/…       one route file per URL; each is three lines that call a handler
  functions/      the handlers: read the request, check who is asking, call a service, answer
  services/       the real work: doubts, AI tutor, papers, the syllabus matcher
  config/         the Supabase connection and the admin key rules
  data/ lib/      sample questions and types used by the syllabus matcher
```

A request travels: route → handler (`functions/`) → service (`services/`) → Supabase.

## 3. Sign-in and roles

1. The student enters their email. The app checks it against the school's list, then Supabase emails a 6-digit code.
2. The student enters the code. Supabase verifies it and creates a session.
3. The website reads the student's row in `profiles` for the role. The role lives only there, never in anything the user can edit.
4. Calls to the backend carry the session token. The backend checks it with Supabase before doing anything.
5. Admin key: a long secret typed in the email box. The backend checks it and sets a signed cookie for 8 hours. See `backend/src/config/adminKey.ts`.

Hiding a button in the website is only for neatness. Row Level Security and the backend checks are the real protection.

## 4. Main tables (Row Level Security on every one)

| Table | Purpose |
|---|---|
| `profiles` | user id, name, role, class, email, registration number |
| `subjects`, `chapters` | the syllabus |
| `papers` | previous-year papers (the PDF files are in the private PYQS bucket) |
| `questions`, `tests`, `test_questions` | mock tests |
| `test_attempts`, `attempt_answers` | what a student submitted |
| `doubts` | a student's question and the teacher's answer |
| `tutor_messages` | the AI tutor chat history |

Answer keys sit apart from questions so a student can never fetch them.
