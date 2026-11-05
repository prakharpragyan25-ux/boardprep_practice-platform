# API contract

List each backend function and each table the frontend reads or writes: name, inputs, outputs, who may call it. Start with: submit_test, get_result, class_performance.



## Doubts: `/api/doubts` (`backend/src/functions/doubts.ts`)

All requests need `Authorization: Bearer <supabase_access_token>`.

| Method | Body | Success | Who may call |
| :-- | :-- | :-- | :-- |
| GET | none | 200 `{ doubts }` | signed-in student (own doubts) |
| POST | `{ classLevel: 10 or 12, subjectId, text }` (text 10 to 600 chars) | 201 `{ doubts }` | signed-in student |
| DELETE | `{ id }` | 200 `{ doubts }` | signed-in student (own doubt) |
| PATCH | `{ id, answer }` | 200 `{ doubt }` | admin / teacher only (403 otherwise) |

## Ask AI: `/api/tutor` (`backend/src/functions/tutor.ts`)

| Method | Query / Body | Success | Notes |
| :-- | :-- | :-- | :-- |
| GET | `?classLevel=10 or 12` | 200 `{ messages, starters }` | History only when signed in |
| POST | `{ question, classLevel }` | 200 `{ text, matched, source: "ai" or "syllabus" }` | 15 questions per 10 min per student (429 after). `/steps` and `/explain` prefixes. Gemini when `GEMINI_API_KEY` is set, otherwise the syllabus matcher |
| DELETE | none | 200 `{ ok: true }` | Clears the student's chat history |
