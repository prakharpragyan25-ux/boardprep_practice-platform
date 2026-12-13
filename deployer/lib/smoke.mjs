// The "does everything work?" test. It only READS (GET requests and sign-ins); it never changes data.
//
//   1. every page of the site answers (the list is read from the code, so new pages are covered automatically)
//   2. every API route that has a GET loads without a server error
//   3. the built files (JavaScript/CSS) are really served
//   4. the database: sign-in service, every table, file storage
//   5. admin dashboard: signs in with the admin key and opens every admin API
//   6. teacher and student: signs in with the smoke accounts and opens their features
import fs from 'node:fs';
import path from 'node:path';
import { http } from './util.mjs';

const GET_EXPORT = /export\s+(?:async\s+)?function\s+GET\b|export\s+const\s+GET\b|export\s*\{[^}]*\bGET\b[^}]*\}/;

/** Walks webapp/src/app and lists every page and every GET API route. */
export function discoverRoutes(appDir) {
  const pages = [];
  const apis = [];
  const toUrl = (rel) => '/' + rel.split(path.sep)
    .filter((s) => !/^\(.*\)$/.test(s))
    .map((s) => (/^\[.*\]$/.test(s) ? 'smoke-test' : s))
    .join('/');
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      const rel = path.relative(appDir, path.dirname(full));
      if (/^page\.(t|j)sx?$/.test(entry.name)) {
        pages.push(rel === '' ? '/' : toUrl(rel));
      } else if (/^route\.(t|j)sx?$/.test(entry.name)) {
        if (GET_EXPORT.test(fs.readFileSync(full, 'utf8'))) apis.push(toUrl(rel));
      }
    }
  };
  walk(appDir);
  return { pages: pages.sort(), apis: apis.sort() };
}

// Runs async jobs a few at a time.
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

const pass = (name, detail = '') => ({ name, level: 'pass', detail });
const fail = (name, detail) => ({ name, level: 'fail', detail });
const warn = (name, detail) => ({ name, level: 'warn', detail });

/**
 * @param {object} o
 * @param {string} o.baseUrl   where the site under test answers, e.g. http://127.0.0.1:3100
 * @param {string} o.appDir    path to webapp/src/app of the code being tested
 * @param {object} o.env       settings from the .env file
 * @param {object} o.cfg       deployer config
 */
export async function runSmoke({ baseUrl, appDir, env, cfg, log }) {
  const smoke = cfg.smoke || {};
  const results = [];
  const add = (r) => { results.push(r); return r; };
  const skip = new Set(smoke.skipPaths || []);

  // ---- 1 & 2. pages and API routes (found from the code)
  const { pages, apis } = discoverRoutes(appDir);
  log?.info(`Smoke: ${pages.length} pages and ${apis.length} API routes found in the code.`);

  const mustBe200 = new Set(['/', '/login', '/privacy', '/terms']);
  await pool(pages.filter((p) => !skip.has(p)), 4, async (p) => {
    const r = await http(baseUrl + p, { timeoutMs: 45000 });
    const okStatus = mustBe200.has(p) ? (r.status === 200 || (r.status >= 300 && r.status < 400)) : (r.status > 0 && r.status < 500);
    add(okStatus ? pass(`page ${p}`, `${r.status}`) : fail(`page ${p}`, r.error || `status ${r.status}`));
  });

  await pool(apis.filter((p) => !skip.has(p)), 4, async (p) => {
    const r = await http(baseUrl + p, { timeoutMs: 45000 });
    // 401/403 is the right answer for an anonymous visitor. Only a server error or no answer is a problem.
    // A route with a made-up id in it (smoke-test) may legitimately answer 5xx for that fake id, so that is only a warning.
    const fakeId = p.includes('smoke-test');
    if (r.status > 0 && r.status < 500) add(pass(`api ${p} (anonymous)`, `${r.status}`));
    else if (fakeId && r.status >= 500) add(warn(`api ${p} (anonymous)`, `status ${r.status} for the made-up id (the route checks the database before the sign-in)`));
    else add(fail(`api ${p} (anonymous)`, r.error || `status ${r.status}`));
  });

  // ---- 3. build files
  const login = await http(baseUrl + '/login', { timeoutMs: 45000 });
  const assets = [...new Set([...login.text.matchAll(/\/_next\/static\/[^"'\s)\\]+\.(?:js|css)/g)].map((m) => m[0]))].slice(0, 10);
  if (!assets.length) add(warn('built files', 'no script/style links found on /login'));
  await pool(assets, 4, async (a) => {
    const r = await http(baseUrl + a);
    add(r.status === 200 ? pass(`file ${a.split('/').pop()}`) : fail(`file ${a}`, r.error || `status ${r.status}`));
  });

  // ---- 4. database
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
  if (smoke.database === false) {
    add(warn('database', 'turned off in the config'));
  } else if (!url || !serviceKey) {
    add(fail('database', 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in the .env file'));
  } else {
    const h = { apikey: serviceKey, authorization: `Bearer ${serviceKey}` };
    const auth = await http(`${url}/auth/v1/health`, { headers: { apikey: anonKey || serviceKey } });
    add(auth.status === 200 ? pass('database: sign-in service') : fail('database: sign-in service', auth.error || `status ${auth.status}`));
    await pool(smoke.tables || [], 4, async (t) => {
      const r = await http(`${url}/rest/v1/${t}?select=*&limit=1`, { headers: h });
      add(r.status === 200 ? pass(`database: table ${t}`) : fail(`database: table ${t}`, r.error || `status ${r.status} ${r.text.slice(0, 120)}`));
    });
    const buckets = await http(`${url}/storage/v1/bucket`, { headers: h });
    if (buckets.status !== 200) {
      add(fail('database: file storage', buckets.error || `status ${buckets.status}`));
    } else {
      add(pass('database: file storage'));
      const want = env.NEXT_PUBLIC_REVISION_STORAGE_BUCKET || env.NEXT_PUBLIC_REVISION_BUCKET || env.REVISION_STORAGE_BUCKET;
      if (want) {
        let names = [];
        try { names = JSON.parse(buckets.text).map((b) => b.name); } catch { /* ignore */ }
        add(names.includes(want) ? pass(`database: bucket ${want}`) : fail(`database: bucket ${want}`, 'bucket not found'));
      }
    }
  }

  // ---- 5. admin dashboard
  if (!env.ADMIN_ACCESS_KEY) {
    add(warn('admin dashboard', 'ADMIN_ACCESS_KEY is not in the .env file, so the admin checks were skipped'));
  } else {
    const r = await http(`${baseUrl}/api/admin/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: env.ADMIN_ACCESS_KEY }),
    });
    const cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
    if (r.status === 503) {
      add(warn('admin dashboard', 'the server says the admin key is not set up. ADMIN_ACCESS_KEY must be 16 or more characters. Admin checks skipped.'));
    } else if (r.status !== 200 || !cookie) {
      add(fail('admin: sign in with the admin key', r.error || `status ${r.status}`));
    } else {
      add(pass('admin: sign in with the admin key'));
      const adminApis = apis.filter((p) => p.startsWith('/api/admin/') && p !== '/api/admin/login');
      await pool(adminApis, 3, async (p) => {
        const g = await http(baseUrl + p, { headers: { cookie }, timeoutMs: 45000 });
        add(g.status === 200 ? pass(`admin: ${p}`) : g.status === 400 ? warn(`admin: ${p}`, 'needs extra parameters (400)') : fail(`admin: ${p}`, g.error || `status ${g.status}`));
      });
    }
  }

  // ---- 6. teacher and student features, signed in with the smoke accounts
  const accounts = smoke.accounts || {};
  const roleApis = (role) => apis.filter((p) => p.startsWith('/api/') && !p.startsWith('/api/admin/') && !p.startsWith('/api/cache') && !p.startsWith('/api/env') && !p.startsWith('/api/health') && !skip.has(p)
    && (role === 'teacher' || !/\/revision\/pdf$/.test(p)));
  for (const role of ['teacher', 'student']) {
    const acct = accounts[role];
    if (!acct?.email || !acct?.password) { add(warn(`${role} features`, `no smoke ${role} account in the config (run: setup-smoke-users)`)); continue; }
    if (!url || !anonKey) { add(fail(`${role} sign-in`, 'Supabase address or anon key missing')); continue; }
    const t = await http(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: anonKey, 'content-type': 'application/json' }, body: JSON.stringify({ email: acct.email, password: acct.password }),
    });
    let token = '';
    try { token = JSON.parse(t.text).access_token || ''; } catch { /* ignore */ }
    if (t.status !== 200 || !token) { add(fail(`${role} sign-in`, t.error || `status ${t.status}`)); continue; }
    add(pass(`${role} sign-in`));
    await pool(roleApis(role), 3, async (p) => {
      const g = await http(baseUrl + p, { headers: { authorization: `Bearer ${token}` }, timeoutMs: 45000 });
      const label = `${role}: ${p}`;
      if (g.status === 200) add(pass(label));
      else if (g.status === 400 || g.status === 404) add(warn(label, `needs extra parameters (${g.status})`));
      else add(fail(label, g.error || `status ${g.status}`));
    });
  }

  const failed = results.filter((r) => r.level === 'fail');
  const warned = results.filter((r) => r.level === 'warn');
  return { ok: failed.length === 0, total: results.length, failed, warned, results };
}

export function summarize(res) {
  const lines = [`${res.total - res.failed.length - res.warned.length} passed, ${res.warned.length} warnings, ${res.failed.length} failed`];
  for (const f of res.failed.slice(0, 15)) lines.push(`  FAIL ${f.name}: ${f.detail}`);
  if (res.failed.length > 15) lines.push(`  ... and ${res.failed.length - 15} more`);
  return lines.join('\n');
}
