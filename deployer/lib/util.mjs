// Small helpers shared by the deployer. No npm packages: Node 20+ only.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Logger that prints to the screen and appends to a file (the file is trimmed when it gets big). */
export function createLogger(file) {
  if (file) fs.mkdirSync(path.dirname(file), { recursive: true });
  const MAX = 5 * 1024 * 1024;
  const write = (level, msg) => {
    const line = `${new Date().toISOString()} [${level}] ${msg}`;
    console.log(line);
    if (!file) return;
    try {
      if (fs.existsSync(file) && fs.statSync(file).size > MAX) fs.renameSync(file, `${file}.old`);
      fs.appendFileSync(file, line + '\n');
    } catch { /* logging must never crash the deployer */ }
  };
  return {
    info: (m) => write('info', m),
    warn: (m) => write('warn', m),
    error: (m) => write('error', m),
  };
}

/**
 * Runs a program (no shell, so no quoting problems) and returns { code, out }.
 * Throws if it exits with a non-zero code, unless allowFail is set.
 */
export function run(cmd, args, { cwd, env, timeoutMs = 30 * 60 * 1000, allowFail = false, log, quiet = false } = {}) {
  // Test hook: if DEPLOYER_SHIM_DIR holds "<cmd>.mjs", run that instead of the real program.
  // (Used only by the self-test, so the whole deploy logic can be exercised without Docker.)
  if (process.env.DEPLOYER_SHIM_DIR && fs.existsSync(path.join(process.env.DEPLOYER_SHIM_DIR, `${cmd}.mjs`))) {
    args = [path.join(process.env.DEPLOYER_SHIM_DIR, `${cmd}.mjs`), ...args];
    cmd = process.execPath;
  }
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, ...(env || {}) }, windowsHide: true });
    let out = '';
    const take = (buf) => {
      const text = buf.toString();
      out += text;
      if (out.length > 200_000) out = out.slice(-100_000);
      if (log && !quiet) for (const line of text.split(/\r?\n/)) if (line.trim()) log.info(`  | ${line}`);
    };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    const timer = setTimeout(() => { out += '\n(timed out)'; child.kill('SIGKILL'); }, timeoutMs);
    child.on('error', (e) => { clearTimeout(timer); reject(new Error(`Could not start ${cmd}: ${e.message}`)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && !allowFail) {
        const tail = out.split(/\r?\n/).slice(-15).join('\n');
        return reject(new Error(`${cmd} ${args.join(' ')} failed (exit ${code})\n${tail}`));
      }
      resolve({ code, out });
    });
  });
}

/** GET/POST with a timeout. Returns { status, headers, text } and never throws on HTTP errors. */
export async function http(url, { method = 'GET', headers = {}, body, timeoutMs = 20000, redirect = 'manual' } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method, headers, body, redirect, signal: ctl.signal });
    const text = await res.text();
    return { status: res.status, headers: res.headers, text };
  } catch (e) {
    return { status: 0, headers: new Headers(), text: '', error: e.name === 'AbortError' ? 'timed out' : e.message };
  } finally {
    clearTimeout(timer);
  }
}

/** Reads a .env file (KEY=value lines, quotes allowed) into an object. */
export function parseEnvFile(file) {
  const env = {};
  if (!file || !fs.existsSync(file)) return env;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7);
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    else val = val.replace(/\s+#.*$/, '');
    env[key] = val;
  }
  return env;
}

/** Sends a message to Telegram and/or a webhook (Slack/Discord style). Never throws. */
export async function notify(cfg, text, log) {
  const n = cfg.notify || {};
  const jobs = [];
  if (n.telegramBotToken && n.telegramChatId) {
    jobs.push(http(`https://api.telegram.org/bot${n.telegramBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: n.telegramChatId, text: text.slice(0, 3900) }),
    }));
  }
  if (n.webhookUrl) {
    jobs.push(http(n.webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 1900), content: text.slice(0, 1900) }),
    }));
  }
  if (!jobs.length) return;
  const results = await Promise.all(jobs);
  for (const r of results) if (r.status < 200 || r.status >= 300) log?.warn(`Notification not delivered (status ${r.status} ${r.error || ''})`);
}
