# Frontend

The website. Next.js, React and TypeScript, with plain CSS.

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000   (start the backend too: see ../backend/README.md)
npm run typecheck
```

Keys go in `frontend/.env.local` (copy `.env.example`). They are public. Every `/api` call is forwarded to the backend (`next.config.ts`).

## Where things are

```
src/app/         pages and routes (login, student/...)
src/components/  the pieces (cards, folders, chat, forms); reactbits/ holds the animated ReactBits components
src/lib/         helpers: sign-in, API calls, scoring, GSAP effects (fx.ts)
src/data/        sample questions until they live in the database
src/styles/      the design: tokens.css has every colour, then one file per area
public/          images, the service worker, and the revision and book files
```

Colours live only in `src/styles/tokens.css`. Content files go in `public/revision` and `public/books` (see the comments in `src/lib/revision.ts` and `src/lib/books.ts`).

Other things worth knowing: dark is the default theme with a light option, Lite mode switches off heavy effects on older phones (`src/lib/lite.ts`), and `docs/gsap-report.md` lists every GSAP effect.
