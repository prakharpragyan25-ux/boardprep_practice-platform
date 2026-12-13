// Copies every Storage bucket and file from Supabase cloud to local. No dependencies (Node 18+).
// Usage: node 2-copy-storage.mjs            copy all buckets
//        node 2-copy-storage.mjs bucketA    copy only the listed buckets
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
for (const line of readFileSync(join(here, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}
const { CLOUD_URL, CLOUD_SERVICE_KEY, LOCAL_URL, LOCAL_SERVICE_KEY } = process.env;
const only = process.argv.slice(2);

const api = (base, key) => (path, opts = {}) =>
  fetch(`${base}/storage/v1${path}`, {
    ...opts,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...(opts.headers || {}) },
  });
const cloud = api(CLOUD_URL, CLOUD_SERVICE_KEY);
const local = api(LOCAL_URL, LOCAL_SERVICE_KEY);

// Walk a bucket and return every file (list entries without an id are folders).
async function listAll(bucket, prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await cloud(`/object/list/${bucket}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!res.ok) throw new Error(`list ${bucket}/${prefix}: ${res.status} ${await res.text()}`);
    const items = await res.json();
    for (const it of items) {
      const p = prefix ? `${prefix}/${it.name}` : it.name;
      if (it.id) files.push({ path: p, mime: it.metadata?.mimetype });
      else files.push(...(await listAll(bucket, p)));
    }
    if (items.length < 1000) break;
  }
  return files;
}

const bres = await cloud('/bucket');
if (!bres.ok) throw new Error(`cloud buckets: ${bres.status} ${await bres.text()}`);
let buckets = await bres.json();
if (only.length) buckets = buckets.filter((b) => only.includes(b.id));

let copied = 0;
let failed = 0;
for (const b of buckets) {
  // Create the bucket locally with the same settings (already existing is fine).
  const cr = await local('/bucket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: b.id,
      name: b.name,
      public: b.public,
      file_size_limit: b.file_size_limit,
      allowed_mime_types: b.allowed_mime_types,
    }),
  });
  if (!cr.ok) {
    const t = await cr.text();
    if (cr.status !== 409 && !t.includes('already exists')) throw new Error(`create bucket ${b.id}: ${cr.status} ${t}`);
  }

  const files = await listAll(b.id);
  console.log(`\n[${b.id}] ${files.length} files (public=${b.public})`);
  for (const [i, f] of files.entries()) {
    const enc = f.path.split('/').map(encodeURIComponent).join('/');
    try {
      const d = await cloud(`/object/${b.id}/${enc}`);
      if (!d.ok) throw new Error(`download ${d.status}`);
      const buf = Buffer.from(await d.arrayBuffer());
      const u = await local(`/object/${b.id}/${enc}`, {
        method: 'POST',
        headers: {
          'Content-Type': f.mime || d.headers.get('content-type') || 'application/octet-stream',
          'x-upsert': 'true',
        },
        body: buf,
      });
      if (!u.ok) throw new Error(`upload ${u.status} ${await u.text()}`);
      copied++;
      if ((i + 1) % 25 === 0 || i + 1 === files.length) console.log(`  ${i + 1}/${files.length}`);
    } catch (e) {
      failed++;
      console.error(`  FAILED ${b.id}/${f.path}: ${e.message}`);
    }
  }
}
console.log(`\nDone. Copied ${copied}, failed ${failed}.`);
process.exit(failed ? 1 : 0);
