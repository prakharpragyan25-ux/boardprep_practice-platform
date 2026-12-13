// Compares row counts (public tables, auth.users/identities) and storage file counts, cloud vs local.
// Usage: node 3-verify.mjs   (uses the pg package already installed in ../database)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
for (const line of readFileSync(join(here, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}
const require = createRequire(join(here, '..', 'database', 'package.json'));
const { Client } = require('pg');

async function counts(url) {
  const ssl = /supabase\.(com|co)/.test(url) ? { rejectUnauthorized: false } : false;
  const c = new Client({ connectionString: url, ssl });
  await c.connect();
  const { rows } = await c.query(`
    select table_schema s, table_name t from information_schema.tables
    where table_type = 'BASE TABLE'
      and (table_schema = 'public' or (table_schema = 'auth' and table_name in ('users', 'identities')))
    order by 1, 2`);
  const out = {};
  for (const r of rows) {
    out[`${r.s}.${r.t}`] = Number((await c.query(`select count(*) from "${r.s}"."${r.t}"`)).rows[0].count);
  }
  const so = await c.query('select bucket_id, count(*) n from storage.objects group by 1 order by 1');
  for (const r of so.rows) out[`storage:${r.bucket_id}`] = Number(r.n);
  await c.end();
  return out;
}

const a = await counts(process.env.CLOUD_DB_URL);
const b = await counts(process.env.LOCAL_DB_URL);
let bad = 0;
for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
  const ok = a[k] === b[k];
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'DIFF'} ${k.padEnd(45)} cloud=${a[k] ?? '-'} local=${b[k] ?? '-'}`);
}
console.log(bad ? `\n${bad} differences` : '\nAll counts match');
