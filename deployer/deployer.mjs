#!/usr/bin/env node
// BoardPrep Deployer: watches GitHub, and when new code lands on main it
//   builds it in Docker  ->  runs the unit tests  ->  starts it on a spare port  ->  tests every page,
//   API route, dashboard and the database  ->  only if all of that passes, swaps it in and restarts the site
//   ->  checks the live site again  ->  goes back to the old version by itself if anything is wrong.
//
// Commands:
//   node deployer.mjs run                  watch main forever (this is what the service runs)
//   node deployer.mjs once                 check main once, deploy if there is something new, then stop
//   node deployer.mjs deploy [--force]     deploy the latest main now (--force even if it failed before)
//   node deployer.mjs rollback             put the previous version back
//   node deployer.mjs status               show what is live, the last result and recent history
//   node deployer.mjs check                check that this server is set up correctly
//   node deployer.mjs smoke [--url URL]    run the full feature/database test against a running site
//   node deployer.mjs setup-smoke-users    create the teacher and student test accounts (one time)
//
// Options: --config <file>   (default: deployer.config.json next to this file, or DEPLOYER_CONFIG)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createLogger, run, sleep, http, parseEnvFile, notify } from './lib/util.mjs';
import { runSmoke, summarize } from './lib/smoke.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const command = args[0] && !args[0].startsWith('--') ? args[0] : 'help';
const flag = (name) => args.includes(`--${name}`);
const option = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

// ------------------------------------------------------------------ config
const DEFAULTS = {
  repoDir: '',            // a dedicated clone of the repository that only the deployer touches
  envFile: '',            // the real .env with the secrets (kept outside the repository)
  stateDir: '',           // where state.json and deployer.log live
  remote: 'origin',
  branch: 'main',
  pollSeconds: 60,
  livePort: 3000,
  testPort: 3100,
  waitSeconds: 150,
  runUnitTests: true,
  composeProject: 'boardprep',
  smoke: {
    database: true,
    skipPaths: [],
    tables: ['profiles', 'subjects', 'chapters', 'questions', 'tests', 'test_questions', 'test_attempts', 'test_progress',
      'attempt_answers', 'question_answers', 'daily_questions', 'daily_attempts', 'announcements', 'doubts', 'papers',
      'qotd', 'revision_sheets', 'tutor_messages'],
    accounts: {},
  },
  notify: { telegramBotToken: '', telegramChatId: '', webhookUrl: '' },
};
const CONFIG_FILE = path.resolve(option('config') || process.env.DEPLOYER_CONFIG || path.join(HERE, 'deployer.config.json'));

function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) {
    console.error(`Config file not found: ${CONFIG_FILE}\nCopy deployer.config.example.json to deployer.config.json and fill it in.`);
    process.exit(2);
  }
  const user = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  const cfg = { ...DEFAULTS, ...user, smoke: { ...DEFAULTS.smoke, ...(user.smoke || {}) }, notify: { ...DEFAULTS.notify, ...(user.notify || {}) } };
  for (const k of ['repoDir', 'envFile', 'stateDir']) {
    if (!cfg[k]) { console.error(`"${k}" is missing in ${CONFIG_FILE}`); process.exit(2); }
    cfg[k] = path.resolve(cfg[k]);
  }
  return cfg;
}
const cfg = loadConfig();
fs.mkdirSync(cfg.stateDir, { recursive: true });
const log = createLogger(path.join(cfg.stateDir, 'deployer.log'));

// ------------------------------------------------------------------ state (what is live, what failed, history)
const STATE_FILE = path.join(cfg.stateDir, 'state.json');
const loadState = () => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return { history: [] }; } };
const saveState = (s) => { fs.writeFileSync(STATE_FILE + '.tmp', JSON.stringify(s, null, 2)); fs.renameSync(STATE_FILE + '.tmp', STATE_FILE); };
let state = loadState();

// ------------------------------------------------------------------ small helpers
const IMAGE = 'boardprep';
const LIVE = cfg.composeProject;
const TEST = `${cfg.composeProject}-test`;
const git = (a, o = {}) => run('git', a, { cwd: cfg.repoDir, quiet: true, ...o });
const docker = (a, o = {}) => run('docker', a, { log, ...o });
const compose = (project, a, env, o = {}) => run('docker', ['compose', '-p', project, ...a], { cwd: cfg.repoDir, env, log, ...o });
const short = (sha) => (sha || '').slice(0, 7) || 'none';
const imageExists = async (tag) => (await run('docker', ['image', 'inspect', tag], { allowFail: true, quiet: true })).code === 0;

async function waitForSite(port, seconds) {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    const h = await http(`http://127.0.0.1:${port}/api/health`, { timeoutMs: 5000 });
    if (h.status === 200 && /"ok"\s*:\s*true/.test(h.text)) {
      const l = await http(`http://127.0.0.1:${port}/login`, { timeoutMs: 20000 });
      if (l.status === 200) return true;
    }
    await sleep(3000);
  }
  return false;
}

async function smokeTest(port) {
  const res = await runSmoke({
    baseUrl: `http://127.0.0.1:${port}`,
    appDir: path.join(cfg.repoDir, 'webapp', 'src', 'app'),
    env: parseEnvFile(cfg.envFile),
    cfg,
    log,
  });
  log.info('Smoke result: ' + summarize(res));
  for (const w of res.warned) log.warn(`  WARN ${w.name}: ${w.detail}`);
  return res;
}

async function startLive(envImage) {
  await compose(LIVE, ['up', '-d', '--no-build', '--force-recreate', 'server'], { BOARDPREP_IMAGE: envImage, BOARDPREP_PORT: String(cfg.livePort) });
}

// ------------------------------------------------------------------ the deploy
async function deploy(sha, why) {
  const started = Date.now();
  const steps = [];
  const record = { sha, startedAt: new Date().toISOString(), why, status: 'running', steps };
  const step = async (name, fn) => {
    log.info(`=== ${name}`);
    const t = Date.now();
    try { const r = await fn(); steps.push({ name, ok: true, secs: Math.round((Date.now() - t) / 1000) }); return r; }
    catch (e) { steps.push({ name, ok: false, secs: Math.round((Date.now() - t) / 1000) }); e.step = name; throw e; }
  };
  let legacy = [];
  let swapped = false;
  const oldSha = state.deployedSha;
  log.info(`##### Deploying ${short(sha)} (${why})`);

  try {
    await step('Check Docker and the settings file', async () => {
      await run('docker', ['info'], { quiet: true }).catch(() => { throw new Error('Docker is not running.'); });
      if (!fs.existsSync(cfg.envFile)) throw new Error(`The settings file is missing: ${cfg.envFile}`);
    });

    await step('Get the code', async () => {
      await git(['checkout', '-f', '--detach', sha]);
      fs.copyFileSync(cfg.envFile, path.join(cfg.repoDir, '.env'));
    });

    await step('Remember the live version', async () => {
      if (await imageExists(`${IMAGE}:latest`)) await docker(['tag', `${IMAGE}:latest`, `${IMAGE}:previous`]);
    });

    await step('Build the new version', async () => {
      await compose(LIVE, ['build', 'server'], { BOARDPREP_IMAGE: `${IMAGE}:candidate` });
    });

    if (cfg.runUnitTests) {
      await step('Run the unit tests', async () => {
        await docker(['run', '--rm', '--entrypoint', 'npm', `${IMAGE}:candidate`, 'run', 'test', '--prefix', 'webapp'], { timeoutMs: 15 * 60 * 1000 });
      });
    }

    try {
      await step(`Start it on test port ${cfg.testPort} and wait for it`, async () => {
        await compose(TEST, ['down', '--remove-orphans'], { BOARDPREP_IMAGE: `${IMAGE}:candidate` }, { allowFail: true, quiet: true });
        await compose(TEST, ['up', '-d', '--no-build', 'server'], { BOARDPREP_IMAGE: `${IMAGE}:candidate`, BOARDPREP_PORT: `127.0.0.1:${cfg.testPort}` });
        if (!(await waitForSite(cfg.testPort, cfg.waitSeconds))) throw new Error('The new version did not start answering.');
      });

      await step('Test every page, feature, dashboard and the database', async () => {
        const res = await smokeTest(cfg.testPort);
        if (!res.ok) { const e = new Error('Tests failed:\n' + summarize(res)); e.smoke = res; throw e; }
      });
    } finally {
      // keep the evidence if something went wrong, then always remove the test copy
      if (steps.some((s) => !s.ok)) await compose(TEST, ['logs', '--tail', '60', 'server'], {}, { allowFail: true });
      await compose(TEST, ['down', '--remove-orphans'], { BOARDPREP_IMAGE: `${IMAGE}:candidate` }, { allowFail: true, quiet: true });
    }

    await step('Swap: put the new version live', async () => {
      const ps = await run('docker', ['ps', '--filter', `publish=${cfg.livePort}`, '--format', '{{.Names}}'], { quiet: true });
      legacy = ps.out.split(/\r?\n/).map((s) => s.trim()).filter((n) => n && !n.startsWith(`${LIVE}-`));
      if (legacy.length) log.info(`An older container is using port ${cfg.livePort} (${legacy.join(', ')}). It is replaced now.`);
      await docker(['tag', `${IMAGE}:candidate`, `${IMAGE}:latest`]);
      if (legacy.length) await docker(['stop', ...legacy]);
      swapped = true;
      await startLive(`${IMAGE}:latest`);
    });

    await step('Check the live site (and restart it if needed)', async () => {
      if (!(await waitForSite(cfg.livePort, cfg.waitSeconds))) throw new Error('The live site is not answering after the swap.');
      const res = await smokeTest(cfg.livePort);
      if (!res.ok) throw new Error('The live site failed the tests after the swap:\n' + summarize(res));
    });

    await step('Clean up', async () => {
      if (legacy.length) await docker(['rm', ...legacy], { allowFail: true });
      await docker(['image', 'prune', '-f'], { allowFail: true, quiet: true });
    });

    state.previousSha = oldSha;
    state.deployedSha = sha;
    state.failedSha = undefined;
    record.status = 'success';
    const secs = Math.round((Date.now() - started) / 1000);
    log.info(`##### Deploy of ${short(sha)} finished in ${secs}s. It is live.`);
    await finish(record, `✅ BoardPrep updated to ${short(sha)} in ${secs}s.\nAll pages, dashboards and the database passed the tests.`);
    return true;
  } catch (err) {
    log.error(`Deploy of ${short(sha)} failed at "${err.step || 'unknown step'}": ${err.message}`);
    record.status = 'failed';
    record.error = `${err.step || ''}: ${String(err.message).slice(0, 1500)}`;
    state.failedSha = sha;
    let outcome = 'The old version is still live and was not touched.';
    if (swapped) {
      try { await restoreOld(legacy); outcome = 'The previous version was put back and is live again.'; record.status = 'rolled-back'; }
      catch (e2) { outcome = `ROLLBACK ALSO FAILED: ${e2.message}. Log in to the server now.`; record.status = 'broken'; log.error(outcome); }
    }
    await finish(record, `❌ BoardPrep update ${short(sha)} FAILED at "${err.step || 'unknown'}".\n${outcome}\n\n${String(err.message).slice(0, 1500)}`);
    return false;
  }
}

async function restoreOld(legacy) {
  log.warn('Going back to the previous version.');
  if (legacy.length) {
    await compose(LIVE, ['down'], {}, { allowFail: true });
    await docker(['start', ...legacy]);
  } else if (await imageExists(`${IMAGE}:previous`)) {
    await docker(['tag', `${IMAGE}:previous`, `${IMAGE}:latest`]);
    await startLive(`${IMAGE}:latest`);
  } else {
    throw new Error('there is no previous version to go back to');
  }
  if (!(await waitForSite(cfg.livePort, cfg.waitSeconds))) throw new Error('the previous version is not answering either');
}

async function finish(record, message) {
  record.endedAt = new Date().toISOString();
  state.last = record;
  state.history = [record, ...(state.history || [])].slice(0, 20);
  saveState(state);
  await notify(cfg, message, log);
}

// ------------------------------------------------------------------ watching GitHub
async function latestRemoteSha() {
  await git(['fetch', '--quiet', cfg.remote, cfg.branch]);
  return (await git(['rev-parse', `${cfg.remote}/${cfg.branch}`])).out.trim();
}

async function cycle({ force = false } = {}) {
  const sha = await latestRemoteSha();
  if (!force && sha === state.deployedSha) return false;
  if (!force && sha === state.failedSha) return false;        // do not retry the same broken commit every minute
  const why = !state.deployedSha ? 'first deploy' : force ? 'started by hand' : `new code on ${cfg.branch}`;
  const before = state.deployedSha;
  const ok = await deploy(sha, why);
  if (ok && before) {
    const changed = (await git(['diff', '--name-only', before, sha, '--', 'deployer'], { allowFail: true })).out.trim();
    if (changed) { log.info('The deployer itself changed. Restarting to use the new version.'); return 'restart'; }
  }
  return ok;
}

// ------------------------------------------------------------------ commands
function acquireLock() {
  const lock = path.join(cfg.stateDir, 'deployer.lock');
  if (fs.existsSync(lock)) {
    const pid = Number(fs.readFileSync(lock, 'utf8'));
    let alive = false;
    try { process.kill(pid, 0); alive = pid !== process.pid; } catch { /* not running */ }
    if (alive) { console.error(`Another deployer is already running (process ${pid}).`); process.exit(3); }
  }
  fs.writeFileSync(lock, String(process.pid));
  const drop = () => { try { fs.unlinkSync(lock); } catch { /* ignore */ } };
  process.on('exit', drop);
}

async function daemon() {
  acquireLock();
  let stopping = false;
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { log.info(`Got ${s}. Stopping after the current step.`); stopping = true; });
  log.info(`Deployer started. Watching ${cfg.remote}/${cfg.branch} every ${cfg.pollSeconds}s.`);
  while (!stopping) {
    try {
      const r = await cycle();
      if (r === 'restart') process.exit(0);          // the service manager starts the new deployer
    } catch (e) {
      log.error(`Check failed (will retry): ${String(e.message).split('\n')[0]}`);
    }
    for (let i = 0; i < cfg.pollSeconds && !stopping; i++) await sleep(1000);
  }
}

async function rollbackCommand() {
  acquireLock();
  if (!(await imageExists(`${IMAGE}:previous`))) { console.error('There is no previous version to go back to.'); process.exit(1); }
  await docker(['tag', `${IMAGE}:previous`, `${IMAGE}:latest`]);
  await startLive(`${IMAGE}:latest`);
  if (!(await waitForSite(cfg.livePort, cfg.waitSeconds))) { console.error('Rolled back, but the site is not answering. Check: docker compose -p boardprep logs server'); process.exit(1); }
  const bad = state.deployedSha;
  state.deployedSha = state.previousSha;
  state.failedSha = bad;                              // so the deployer does not put the bad version back
  saveState(state);
  await notify(cfg, `↩️ BoardPrep was rolled back by hand to ${short(state.deployedSha)}.`, log);
  console.log(`Rolled back. The previous version (${short(state.deployedSha)}) is live. ${short(bad)} will not be deployed again until you push new code or run: deploy --force`);
}

function statusCommand() {
  const last = state.last;
  console.log(`Live now      : ${short(state.deployedSha)}`);
  console.log(`Previous      : ${short(state.previousSha)}`);
  if (state.failedSha) console.log(`Skipped (failed): ${short(state.failedSha)}  - fix it and push, or run: deploy --force`);
  if (last) {
    console.log(`Last attempt  : ${short(last.sha)}  ${last.status.toUpperCase()}  (${last.startedAt})`);
    for (const s of last.steps || []) console.log(`   ${s.ok ? 'ok  ' : 'FAIL'} ${s.name} (${s.secs}s)`);
    if (last.error) console.log(`   ${last.error.split('\n').join('\n   ')}`);
  }
  console.log(`\nLog file      : ${path.join(cfg.stateDir, 'deployer.log')}`);
}

async function checkCommand() {
  let bad = 0;
  const ok = (m) => console.log(`  OK    ${m}`);
  const no = (m) => { bad++; console.log(`  FIX   ${m}`); };
  console.log('Checking this server...');
  (await run('docker', ['info'], { allowFail: true, quiet: true })).code === 0 ? ok('Docker is running') : no('Docker is not running or not installed');
  (await run('docker', ['compose', 'version'], { allowFail: true, quiet: true })).code === 0 ? ok('docker compose is available') : no('docker compose is missing');
  (await run('git', ['--version'], { allowFail: true, quiet: true })).code === 0 ? ok('git is installed') : no('git is not installed');
  if (fs.existsSync(path.join(cfg.repoDir, '.git'))) {
    const f = await git(['fetch', '--quiet', cfg.remote, cfg.branch], { allowFail: true });
    f.code === 0 ? ok(`can read ${cfg.remote}/${cfg.branch} from GitHub`) : no(`cannot fetch from GitHub (deploy key or network?): ${f.out.trim().split('\n').pop()}`);
  } else no(`repoDir is not a git clone: ${cfg.repoDir}`);
  if (fs.existsSync(cfg.envFile)) {
    ok('settings file found');
    const env = parseEnvFile(cfg.envFile);
    for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) env[k] ? ok(`${k} is set`) : no(`${k} is missing in the settings file`);
    if (!env.ADMIN_ACCESS_KEY) console.log('  note  ADMIN_ACCESS_KEY is not set, so the admin dashboard cannot be tested');
    else if (env.ADMIN_ACCESS_KEY.trim().length < 16) no('ADMIN_ACCESS_KEY is shorter than 16 characters, so the app switches the admin login OFF. Use a longer key');
    else ok('ADMIN_ACCESS_KEY is set (admin dashboard will be tested)');
    if (env.BOARDPREP_DEMO_LOGIN === '1') no('BOARDPREP_DEMO_LOGIN=1 is in the settings file. Remove it: it opens the demo admin login on the public site');
  } else no(`settings file not found: ${cfg.envFile}`);
  const acc = cfg.smoke.accounts || {};
  acc.student && acc.teacher ? ok('smoke test accounts are configured') : console.log('  note  no smoke accounts yet. Run: node deployer.mjs setup-smoke-users');
  cfg.notify.telegramBotToken || cfg.notify.webhookUrl ? ok('notifications are configured') : console.log('  note  no notifications configured (Telegram or webhook)');
  console.log(bad ? `\n${bad} thing(s) to fix.` : '\nAll good.');
  process.exit(bad ? 1 : 0);
}

async function smokeCommand() {
  const base = option('url') || `http://127.0.0.1:${cfg.livePort}`;
  const u = new URL(base);
  if (!u.hostname) { console.error('--url is not a web address'); process.exit(2); }
  if (!fs.existsSync(path.join(cfg.repoDir, 'webapp', 'src', 'app'))) { console.error('repoDir has no webapp/src/app. Check repoDir in the config.'); process.exit(2); }
  const res = await runSmoke({ baseUrl: base.replace(/\/$/, ''), appDir: path.join(cfg.repoDir, 'webapp', 'src', 'app'), env: parseEnvFile(cfg.envFile), cfg, log });
  for (const r of res.results.sort((a, b) => a.name.localeCompare(b.name))) console.log(`${r.level.toUpperCase().padEnd(4)}  ${r.name}${r.detail ? '  ' + r.detail : ''}`);
  console.log('\n' + summarize(res));
  process.exit(res.ok ? 0 : 1);
}

async function setupSmokeUsers() {
  const env = parseEnvFile(cfg.envFile);
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed in the settings file.'); process.exit(2); }
  const h = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  raw.smoke = raw.smoke || {};
  raw.smoke.accounts = raw.smoke.accounts || {};
  console.log('Creating two test accounts (they will show up in the admin Users list as "Deploy smoke ...").');
  for (const role of ['teacher', 'student']) {
    const email = `smoke.${role}@boardprep-smoke.test`;
    const password = crypto.randomBytes(18).toString('base64url');
    let id;
    const c = await http(`${url}/auth/v1/admin/users`, { method: 'POST', headers: h, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: `Deploy smoke ${role}` } }) });
    if (c.status === 200 || c.status === 201) id = JSON.parse(c.text).id;
    else {
      const list = await http(`${url}/auth/v1/admin/users?per_page=1000`, { headers: h });
      const found = (JSON.parse(list.text || '{}').users || []).find((x) => x.email === email);
      if (!found) { console.error(`Could not create ${email}: status ${c.status} ${c.text.slice(0, 200)}`); process.exit(1); }
      id = found.id;
      const u = await http(`${url}/auth/v1/admin/users/${id}`, { method: 'PUT', headers: h, body: JSON.stringify({ password }) });
      if (u.status !== 200) { console.error(`Could not reset the password of ${email}: ${u.status}`); process.exit(1); }
    }
    const profile = { id, email, full_name: `Deploy smoke ${role}`, role, ...(role === 'student' ? { class_level: 10, section: 'A' } : { subject: 'Mathematics' }) };
    const p = await http(`${url}/rest/v1/profiles?on_conflict=id`, { method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(profile) });
    if (p.status >= 300) { console.error(`Account made, but its profile failed: ${p.status} ${p.text.slice(0, 200)}`); process.exit(1); }
    raw.smoke.accounts[role] = { email, password };
    console.log(`  ready: ${email}`);
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(raw, null, 2));
  console.log(`Saved to ${CONFIG_FILE}. Keep that file private (only the deployer user should read it).`);
}

// ------------------------------------------------------------------ go
const commands = {
  run: daemon,
  once: async () => { acquireLock(); const r = await cycle(); console.log(r === false ? 'Nothing to deploy.' : 'Done.'); },
  deploy: async () => { acquireLock(); const sha = await latestRemoteSha(); await deploy(sha, 'started by hand'); },
  rollback: rollbackCommand,
  status: async () => statusCommand(),
  check: checkCommand,
  smoke: smokeCommand,
  'setup-smoke-users': setupSmokeUsers,
};
if (!commands[command]) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 18).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(command === 'help' ? 0 : 1);
}
commands[command]().then(() => { if (command !== 'run') process.exit(0); }).catch((e) => { log.error(e.stack || e.message); process.exit(1); });
