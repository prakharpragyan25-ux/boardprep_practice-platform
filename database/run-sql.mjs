// Shared runner used by migrate.mjs, policies.mjs and seed.mjs.
//
// Runs the given .sql files in order against DATABASE_URL. Each file runs inside a
// transaction and is recorded in public.applied_sql_files, so running it again (every
// start.bat / start.sh) skips files that already ran instead of failing on "already exists".
//
// Exit codes: 0 = ok, 1 = a file failed, 2 = DATABASE_URL is not set (nothing was run).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, '..', '.env') }); // project-root .env, whatever the current folder is

export async function runSqlFiles({ label, folder, files }) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn(`[${label}] DATABASE_URL is not set (put it in .env at the project root). Skipping.`);
    process.exit(2);
  }

  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const client = new pg.Client({
    connectionString: url,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.applied_sql_files (
        file TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
    // Not exposed through the Supabase API.
    await client.query('ALTER TABLE public.applied_sql_files ENABLE ROW LEVEL SECURITY');

    let ran = 0;
    for (const file of files) {
      const key = `${folder}/${file}`;
      const done = await client.query('SELECT 1 FROM public.applied_sql_files WHERE file = $1', [key]);
      if (done.rowCount) {
        console.log(`[${label}] ${file}: already applied, skipping`);
        continue;
      }
      const sql = fs.readFileSync(path.join(here, folder, file), 'utf8');
      console.log(`[${label}] ${file}: running...`);
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO public.applied_sql_files (file) VALUES ($1)', [key]);
        await client.query('COMMIT');
        ran++;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`${file}: ${err.message}`);
      }
    }
    console.log(`[${label}] done (${ran} new, ${files.length - ran} already applied).`);
  } catch (err) {
    console.error(`[${label}] failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}
