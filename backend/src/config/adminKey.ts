import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/*
 * Admin key. A long secret that only the owner knows (ADMIN_ACCESS_KEY in the server environment, never in the browser).
 * Typing it on the sign-in screen gives an admin session without any email being marked as admin.
 *
 * Why it must be long: a short code such as 009 has only 1000 possibilities and could be guessed in seconds. The key must be at
 * least 16 characters, it is compared in constant time, wrong tries are limited per address, and the session is a signed cookie that
 * expires after 8 hours. If ADMIN_ACCESS_KEY is missing or too short, the admin key is switched off.
 */
export const ADMIN_COOKIE = "bp_admin";
export const ADMIN_KEY_MIN = 16;
export const ADMIN_KEY_USER = "admin-key";
const SESSION_MS = 8 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

const digest = (s: string) => createHash("sha256").update(s).digest();
const configuredKey = () => (process.env.ADMIN_ACCESS_KEY ?? "").trim();

export const adminKeyConfigured = () => configuredKey().length >= ADMIN_KEY_MIN;

export function checkAdminKey(input: unknown): boolean {
  if (!adminKeyConfigured() || typeof input !== "string") return false;
  return timingSafeEqual(digest(input.trim()), digest(configuredKey()));
}

const secret = () => (process.env.ADMIN_SESSION_SECRET ?? "").trim() || configuredKey();
const mac = (exp: number) => createHmac("sha256", secret()).update(`admin.${exp}`).digest("hex");

export function signAdminToken(now = Date.now()): { token: string; maxAgeSeconds: number } {
  const exp = now + SESSION_MS;
  return { token: `${exp}.${mac(exp)}`, maxAgeSeconds: Math.floor(SESSION_MS / 1000) };
}

export function verifyAdminToken(token: string | undefined | null, now = Date.now()): boolean {
  if (!adminKeyConfigured() || !token) return false;
  const [expText, given] = token.split(".");
  const exp = Number(expText);
  if (!Number.isFinite(exp) || exp < now || !given) return false;
  const want = Buffer.from(mac(exp), "hex");
  const have = Buffer.from(given, "hex");
  return want.length === have.length && timingSafeEqual(want, have);
}

export function adminCookieValue(cookieHeader: string | undefined | null): string | null {
  const match = new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`).exec(cookieHeader ?? "");
  return match ? decodeURIComponent(match[1]) : null;
}

export const hasAdminSession = (cookieHeader: string | undefined | null) => verifyAdminToken(adminCookieValue(cookieHeader));

// wrong tries per address, kept in memory (one server). Five wrong tries lock that address for 15 minutes.
const fails = new Map<string, { n: number; until: number }>();

export function adminAttemptAllowed(ip: string, now = Date.now()): boolean {
  const f = fails.get(ip);
  return !f || f.until <= now || f.n < MAX_FAILS;
}

export function recordAdminFailure(ip: string, now = Date.now()) {
  const f = fails.get(ip);
  const fresh = !f || f.until <= now;
  const n = fresh ? 1 : f.n + 1;
  fails.set(ip, { n, until: now + LOCK_MS });
}

export const clearAdminFailures = (ip: string) => void fails.delete(ip);
