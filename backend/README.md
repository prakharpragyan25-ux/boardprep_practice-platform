# Backend

Server-side logic that must not run in the browser.

- `src/functions`: scoring and analytics functions
- `src/services`: shared logic
- `src/config`: environment and setup
- `tests/`: tests

The service_role key lives only here, in environment variables. Never commit it. See `docs/architecture.md` section 6.

