# Working together

- **Folders:** `frontend/` is the website, `backend/` is the API server, `database/` is the SQL. Keep each change inside the folder it belongs to.
- **Branches:** do not push straight to `main`. Make a branch (for example `backend/doubts-reply`), push it, and open a pull request. Never force-push `main`: it wipes other people's work.
- **Pull first:** run `git pull` before you start, and again before you push.
- **Keys:** never commit a `.env.local` file or the service role key. `frontend/.env.local` is public keys only. `backend/.env.local` is secret.
- **Agree on the API first:** write the call in `docs/api.md` before building against it.
- **Check before a pull request:** `npm run typecheck` in `frontend/` and `backend/`, and `npm test` in `backend/`.
- **Run everything:** double-click `start.bat` on Windows, `start.command` on macOS, or run `bash start.sh` on either. It installs what is missing. Use `bash student.sh` / `bash teacher.sh` (or the `.bat` / `.command` versions) to open one portal directly.
