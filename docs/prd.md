# BoardPrep: Product Requirements

Version 2.0. Replaces the local-only prototype PRD.

## 1. What it is

BoardPrep is a board exam preparation platform for Class 10 and Class 12 students. Students practise previous-year questions (PYQs), take timed mock and revision tests, see results by topic, and generate revision sheets. Teachers manage the question bank and mock tests and see class performance.

## 2. Users

| User | Needs |
|---|---|
| Student (Class 10 or 12) | Find questions fast, take timed tests, understand mistakes, know what to revise |
| Teacher | Browse and add questions, build mock tests, see class results by topic |

## 3. Core decisions

- **Login:** email OTP through Supabase Auth. We do not write our own OTP logic. Mobile-number OTP is out of scope for now (needs a paid SMS provider).
- **Roles:** a user never picks their role at login. The role (`student` or `teacher`) is stored in the `profiles` table and set by an admin. Teachers are approved, not self-declared.
- **Data:** a real database (Supabase Postgres) with Row Level Security on every table.
- **Scoring:** done on the server, so students can never read answer keys from the browser.
- **Content:** PYQs only if we have a verified source and permission. Anything else is labelled "sample question".

## 4. Features

1. **Login with email OTP**, logout, and role-based redirect to the right dashboard.
2. **Student dashboard:** welcome, continue learning, quick actions, question of the day, recent scores, topics to revise.
3. **Subjects and chapters:** by class, with question counts and filters (year, type).
4. **PYQs:** browse, open a question, see marks, reveal the sample answer, track attempted questions.
5. **Question of the day.**
6. **Mock tests and revision tests:** timer, question navigator, mark for review, unanswered indicators, submit with confirmation, auto-submit at zero.
7. **Scoring:** objective questions scored on the server; short answers use a clearly labelled simple matching method (not AI).
8. **Results:** marks, percentage, correct/incorrect/unanswered, per-question review, topic performance, suggested topics.
9. **Revision sheets:** from stored templates and content, with a clear message when content is missing.
10. **Teacher dashboard:** question bank, add and edit questions, build mock tests (pick questions, marks, duration), preview, class performance by topic.

## 5. Out of scope for now

Payments, video generation, paid AI APIs, mobile-number OTP, school information system integration, live board integration.

## 6. Milestones

1. **M1:** project setup, Supabase project, email OTP login, roles, dashboards (empty).
2. **M2:** subjects, chapters, sample questions, PYQ browse.
3. **M3:** test engine, server-side scoring, results.
4. **M4:** teacher question and test management, class analytics.
5. **M5:** revision sheets, question of the day, polish, accessibility pass.

## 7. Done means

Login works with real OTP emails, each role sees only its own data (proved by RLS tests), tests score correctly, the UI works on phone and laptop, and the README explains setup.
