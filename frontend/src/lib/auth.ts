import type { DemoRole, DemoSession } from "./types";

/*
 * TEMPORARY demo auth. It exists only so the app runs before Supabase is connected.
 * It is NOT secure. When Supabase Auth is ready, replace this whole file with
 * calls to supabase.auth.signInWithOtp / verifyOtp and read the role from the
 * `profiles` table. The functions below keep the same names so pages do not change.
 * See docs/security.md.
 */

const SESSION_KEY = "boardprep.session";
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_SENDS = 4;

type Challenge = {
  email: string;
  code: string;
  expiresAt: number;
  attempts: number;
  sentAt: number;
  sends: number;
};

// Kept in memory only. OTPs are never written to browser storage.
let challenge: Challenge | null = null;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const makeCode = () => String(Math.floor(100000 + Math.random() * 900000));

type Result = { ok: true } | { ok: false; error: string };

export function requestOtp(rawEmail: string): Result {
  const email = rawEmail.trim().toLowerCase();
  if (!emailPattern.test(email)) {
    return { ok: false, error: "Enter a valid email address, like name@school.com." };
  }
  const now = Date.now();
  const sameUser = challenge?.email === email ? challenge : null;
  if (sameUser) {
    const wait = Math.ceil((sameUser.sentAt + RESEND_COOLDOWN_MS - now) / 1000);
    if (wait > 0) return { ok: false, error: `Wait ${wait} seconds before asking for a new code.` };
    if (sameUser.sends >= MAX_SENDS) {
      return { ok: false, error: "Too many codes requested. Try again later." };
    }
  }
  challenge = {
    email,
    code: makeCode(),
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    sentAt: now,
    sends: (sameUser?.sends ?? 0) + 1,
  };
  return { ok: true };
}

export function getChallenge() {
  if (!challenge) return null;
  return {
    email: challenge.email,
    demoCode: challenge.code,
    resendInSeconds: Math.max(0, Math.ceil((challenge.sentAt + RESEND_COOLDOWN_MS - Date.now()) / 1000)),
  };
}

function nameFromEmail(email: string) {
  const local = email.split("@")[0].replace(/[^a-zA-Z]+/g, " ").trim();
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "Student";
}

export function verifyOtp(code: string): Result {
  if (!challenge) return { ok: false, error: "Start again and request a new code." };
  if (Date.now() > challenge.expiresAt) {
    challenge = null;
    return { ok: false, error: "That code expired. Request a new one." };
  }
  if (challenge.attempts >= MAX_ATTEMPTS) {
    challenge = null;
    return { ok: false, error: "Too many wrong tries. Request a new code." };
  }
  if (code.trim() !== challenge.code) {
    challenge.attempts += 1;
    const left = MAX_ATTEMPTS - challenge.attempts;
    return { ok: false, error: `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.` };
  }
  // Demo shortcut only: an email containing "teacher" opens the teacher view.
  // Real roles come from the `profiles` table, set by an admin.
  const role: DemoRole = /teacher/i.test(challenge.email) ? "teacher" : "student";
  const session: DemoSession = {
    userId: `demo-${challenge.email}`,
    role,
    displayName: nameFromEmail(challenge.email),
    email: challenge.email,
  };
  challenge = null; // single use
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    return { ok: false, error: "Your browser blocked saving the session. Allow site data and retry." };
  }
  return { ok: true };
}

export function getSession(): DemoSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as DemoSession) : null;
  } catch {
    return null;
  }
}

export function signOut() {
  challenge = null;
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* nothing to clear */
  }
}
