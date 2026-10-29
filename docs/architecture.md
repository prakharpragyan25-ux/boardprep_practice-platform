# BoardPrep: Architecture

Version 2.0

## 1. Big picture

```
Browser (frontend/, Next.js)
        |
        |  Supabase client (anon key) + calls to backend
        v
Backend (backend/): server-side logic: scoring, class analytics
        |
        v
Database (database/): Supabase Postgres + Auth, with Row Level Security
```

| Folder | Owner | What lives there |
|---|---|---|
| `frontend/` | Bhargow | Next.js + React + TypeScript app |
| `backend/` | Teammates | Server-side logic that must not run in the browser (scoring, answer keys, analytics) |
| `database/` | Teammates | SQL migrations, RLS policies, seed data for Supabase |

## 2. Tech stack

- Frontend: Next.js (App Router), React, TypeScript, CSS variables for design tokens
- Auth: Supabase Auth, email OTP
- Database: Supabase Postgres with RLS
- Testing: Vitest for logic, plus component tests
- Pin the Node.js version in the README

## 3. Login and roles

1. User enters email and requests an OTP. Supabase emails it.
2. User enters the code. Supabase verifies it and creates a session.
3. The app reads the user's row in `profiles` to get the role.
4. Next.js middleware sends `student` to `/student/dashboard` and `teacher` to `/teacher/dashboard`.

Rules: the role lives only in `profiles` (changed by an admin). It is never read from user-editable metadata. Frontend role checks are for navigation only; RLS is the real protection.

## 4. Routes

Public: `/login`, `/verify-otp`

Student: `/student/dashboard`, `/student/pyqs`, `/student/pyqs/[questionId]`, `/student/mock-tests`, `/student/tests/[testId]`, `/student/results/[attemptId]`, `/student/revision-tests`, `/student/revision-sheets`

Teacher: `/teacher/dashboard`, `/teacher/questions`, `/teacher/questions/new`, `/teacher/questions/[questionId]/edit`, `/teacher/mock-tests`, `/teacher/mock-tests/new`, `/teacher/mock-tests/[testId]/edit`, `/teacher/performance`

## 5. Main tables (RLS on all)

| Table | Purpose | Who can access |
|---|---|---|
| `profiles` | user id, name, role, class | user reads own; admin writes role |
| `subjects`, `chapters` | syllabus structure | all signed-in users read; teachers write |
| `questions` | question text, type, marks, options, source label | students read the safe columns only; teachers read and write |
| `question_answers` | answer keys and explanations | no student access; used by backend scoring |
| `tests`, `test_questions` | mock and revision tests | students read published; teachers write |
| `test_attempts`, `attempt_answers` | a student's submitted tests | student reads and inserts own; teachers read via aggregate views |
| `revision_content` | revision sheet content | signed-in users read |

Answer keys sit in their own table so a student can never fetch them through the API.

## 6. Scoring flow

1. Student submits answers from the test screen.
2. Backend function loads the answer keys with a privileged server credential.
3. It scores objective questions, applies the short-answer matching rule, and writes `test_attempts`.
4. It returns the result and topic summary to the browser.

The `service_role` key exists only on the server, never in `frontend/`.

## 7. Frontend structure (inside `frontend/src/`)

- `app/`: pages and routes
- `components/`: reusable UI
- `features/`: auth, pyqs, tests, results, revision, teacher
- `lib/`: Supabase client, validation, helpers
- `services/`: calls to backend and database
- `styles/`: design tokens and global CSS

Timer and test state stay out of visual components.

## 8. Testing

- Unit: scoring, percentage, unanswered handling, topic summaries
- RLS tests: a student cannot read other students' attempts or any answer key; a student cannot write questions
- Workflow: login, wrong OTP, logout, test submit, auto-submit on timeout, teacher creates question and test
- Checks before merge: lint, type check, tests, build
