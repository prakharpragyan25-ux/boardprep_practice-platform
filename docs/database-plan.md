# BoardPrep: 10-step plan to move to the database

Audience: the database and backend developers. Stack: Supabase (Postgres and Auth). Read `architecture.md` and `security.md` first.

Today the app runs on demo code in the browser. This plan replaces it, step by step, with a real database. Steps 1 to 3 unblock everything else, so do them first.

| Who | Steps |
|---|---|
| Database developer | 1, 2, 3, 4, 5, 6, 7, 9 |
| Backend developer | 8 (and helps with 7 and 9) |
| Frontend (Bhargow) | 10, plus testing every step in the app |

## Step 1. Create the Supabase project

- One project owner creates it (choose the region closest to the students, for example Mumbai). Invite both developers and Bhargow.
- Create a second project for testing so nobody experiments on real data.
- Collect the project URL and the `anon` key. Share them privately, never through Git.
- Put the `service_role` key only in the backend's server environment.
- Fill in `.env.example` with the final variable names.

Done when: all three people can open the dashboard, and `.env.local` works on Bhargow's machine.

## Step 2. Set up email OTP login

- Turn on email OTP in Supabase Auth. Code length 6, expiry 5 minutes.
- Connect a free SMTP sender (Resend or Brevo). Supabase's built-in email allows only a few messages an hour and will break a demo.
- Turn off password sign-up. Edit the email template so it reads clearly ("Your BoardPrep code").
- Turn on Supabase's built-in rate limits for sending and verifying codes.

Done when: a real email arrives with a code, and a wrong or expired code is rejected.

## Step 3. Core tables and roles (migration 001)

Write every change as a numbered SQL file in `database/migrations/`. Never edit the dashboard by hand.

- `profiles`: `id` (references `auth.users`), `full_name`, `role` (`student`, `teacher`, `admin`, default `student`), `class_level` (10 or 12), `created_at`.
- A trigger that creates a `profiles` row when someone signs up.
- `subjects` and `chapters` (match the ids in `frontend/src/data/content.ts`, for example `quadratic-equations`).
- Only an admin can change `role`. Never read the role from user-editable metadata.

Done when: signing up creates a profile, and a student cannot change their own role.

## Step 4. Content tables (migration 002)

- `questions`: text, type (`mcq` or `short-answer`), marks, options, chapter, `source_label` (`verified-pyq` or `sample`), optional year.
- `question_answers`: correct option, keywords, sample answer, explanation. A separate table, so students can never read answer keys.
- `tests` and `test_questions`: title, class, subject, duration, published flag, question order.
- `daily_questions`: the question of the day (text, chapter, key ideas, need, sample answer).
- `papers` and `revision_items`: metadata for the PDF papers, cheat sheets and videos (class, subject, chapter, year or title, storage path).

Done when: the sample data in `content.ts` and `daily.ts` can be loaded with a seed script.

## Step 5. Student activity tables (migration 003)

- `test_attempts` (student, test, score, total, submitted at) and `attempt_answers` (per question: answer, correct, marks earned).
- `test_progress`: the unfinished test (answers, review marks, current question, end time). It replaces the browser storage in `lib/progress.ts`.
- `daily_attempts`: the student's answer to the question of the day, and the result.
- A view or function for streak and XP, so the numbers match the app (XP is 10 points per mark earned).

Done when: every field the app saves today has a column.

## Step 6. Row Level Security on every table

Turn on RLS for every table and write the policies in `database/policies/`.

- Students: read published tests and questions (without answers); read and insert only their own attempts, progress and daily answers.
- Students: no access at all to `question_answers`.
- Teachers: read and write questions, tests and content. Read class results only through aggregate views.
- Admins: manage roles and users.
- Content (papers, revision): all signed-in users can read; teachers and admins can write.
- Add a helper such as `is_teacher()`. Never disable RLS to make a query work.

Done when: every table has RLS on and at least one explicit policy.

## Step 7. Prove the security with tests

Write SQL tests in `database/tests/` (pgTAP, or plain scripts run as different users). They must show:

- A student cannot read another student's attempts.
- A student cannot read any answer key.
- A student cannot create or edit questions or tests.
- A student cannot change their own role.
- A teacher cannot see individual students' answers, only class totals.

Run them in the test project on every change. Fix the policy when a test fails.

Done when: all tests pass and the commands are written in `database/README.md`.

## Step 8. Server logic (backend)

Use Supabase functions or Edge Functions, written in `backend/src/functions/`.

- `submit_test`: load the answer keys with the service role, score the answers (the rules in `frontend/src/lib/scoring.ts`: marks, percentage, topic totals, keyword match for short answers), save the attempt, and return the result.
- `check_daily_answer`: the same key-idea check as `frontend/src/lib/qotd.ts`, run on the server.
- `class_performance`: class results by topic for teachers.
- Keep the `service_role` key in server environment variables only. Add unit tests for scoring that run without a database.

Done when: the same answers give the same score as the current frontend code.

## Step 9. File storage

- Create three private buckets: `papers`, `cheat-sheets`, `videos`.
- Policies: signed-in users read, teachers and admins upload. Set size limits (PDFs 20 MB, videos 100 MB).
- Move the files from `frontend/public/papers` and `frontend/public/revision` into the buckets, keeping the layout `<class>/<subject>/<file>`.
- Serve files with short-lived signed URLs.
- Only upload papers and videos the team has the right to use.

Done when: a student can open a paper from a signed link, and a signed-out person cannot.

## Step 10. Connect the frontend and go live

Bhargow replaces the demo code, one file at a time, keeping the function names so the pages do not change:

| Demo code today | Replaced by |
|---|---|
| `lib/auth.ts` | `supabase.auth.signInWithOtp` and `verifyOtp`; role read from `profiles` |
$1
| `lib/catalog.ts` (teacher questions, tests, publish state) | `questions`, `question_answers`, `tests`, `test_questions` tables; teacher writes allowed by RLS |
| `data/cohort.ts` (sample class data) | aggregate views over `test_attempts`, never individual answers |
| `data/content.ts`, `data/daily.ts` | questions, tests, daily questions |
| `lib/papers.ts`, `lib/revision.ts` | `papers` and `revision_items` plus storage |
| scoring in `lib/scoring.ts` | the `submit_test` function |

Then:

- Delete the demo OTP and browser storage code, and update `frontend/README.md`.
- Add Next.js middleware that sends signed-out users to `/login`.
- Write the Privacy Policy and Terms of Service before real students sign in. Students may be under 18, so confirm what consent the school and parents must give.
- Turn on backups, set up a staging and a production project, and run the full security checklist in `security.md`.

Done when: a new person can sign in with a real email, take a test, and see their result, with no demo code left.

## Risks to watch

- Answer keys leaking through the API. Test it in step 7.
- Supabase email limits during a demo. Fix it in step 2.
- Two people editing the same migration. Use branches `database/<topic>` and number the files.
- Real student data without a privacy policy. Do not go live before it exists.
