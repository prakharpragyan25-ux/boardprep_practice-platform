import type { DemoRole, DemoSession } from "./types";
import { supabase, supabaseConfigured } from "./supabase";

/*
 * Sign-in. Two modes, with the same function names so the pages do not care which one runs:
 *
 *  - LIVE (Supabase connected): the school registration number is checked against the school's list, Supabase
 *    emails a 6-digit code, and the code is verified by Supabase Auth. We never write our own OTP logic.
 *    The role and class come from the `profiles` table. See docs/security.md and docs/database-plan.md.
 *  - DEMO (no Supabase variables): a random code is shown on screen and nothing leaves the browser.
 *    It is NOT secure and exists only so the app runs before Supabase is set up.
 *
 * The small session saved in sessionStorage is only a cache so pages can draw the student's name at once.
 * The real protection is the database: Row Level Security decides what each signed-in person can read.
 */

const SESSION_KEY = "boardprep.session";
const PENDING_KEY = "boardprep.pending"; // live mode: who is signing in. Never holds the code.
const CLASS_KEY = "boardprep.class"; // same key the class picker uses
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_SENDS = 4;
const CODE_LENGTH = 6;

export const authIsLive = supabaseConfigured;

/*
 * LOCAL SHORTCUT. Typing ADMIN_CODE in the email box or in the school registration box signs in as the admin at
 * once. It works under `next dev` and in builds made by start.bat or start.sh, which set NEXT_PUBLIC_DEV_LOGIN=1,
 * with or without Supabase connected. A build made any other way (for example on a host) does not have it.
 * It only opens the screens: it is not a real Supabase login, so it can never read real student data.
 * The same switch lets a local copy fall back to an on-screen demo code while the Supabase database is not
 * set up yet. Delete both when the demo login goes.
 */
const LOCAL_SHORTCUT = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_LOGIN === "1";
const ADMIN_CODE = "001";

type Challenge = {
  email: string;
  regNo: string;
  code: string;
  expiresAt: number;
  attempts: number;
  sentAt: number;
  sends: number;
  /** True when Supabase is connected but its database is not set up, so a demo code was used instead of an email. */
  fallback?: boolean;
};

// Demo mode keeps the code in memory only. Codes are never written to browser storage.
let challenge: Challenge | null = null;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const regNoPattern = /^[A-Za-z0-9][A-Za-z0-9\-/ ]{2,19}$/;

const makeCode = () => String(Math.floor(100000 + Math.random() * 900000));

type Result = { ok: true } | { ok: false; error: string };
export type SignInResult = { ok: true; direct?: boolean } | { ok: false; error: string; field?: "email" | "regNo" };

function saveSession(session: DemoSession): Result {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    return { ok: false, error: "Your browser blocked saving the session. Allow site data and retry." };
  }
  return { ok: true };
}

function validate(rawEmail: string, rawRegNo: string): { ok: true; email: string; regNo: string } | { ok: false; error: string; field: "email" | "regNo" } {
  const email = rawEmail.trim().toLowerCase();
  if (!emailPattern.test(email)) {
    return { ok: false, field: "email", error: "Enter a valid email address, like name@school.com." };
  }
  const regNo = rawRegNo.trim();
  if (!regNoPattern.test(regNo)) {
    return { ok: false, field: "regNo", error: "Enter your school registration number (3 to 20 letters or numbers)." };
  }
  return { ok: true, email, regNo };
}

type Pending = { email: string; regNo: string; sentAt: number; sends: number };

function readPending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}

function writePending(p: Pending) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    /* the code screen will ask the student to start again */
  }
}

// ---------------------------------------------------------------- step 1: ask for a code
export async function requestOtp(rawEmail: string, rawRegNo: string): Promise<SignInResult> {
  if (LOCAL_SHORTCUT && (rawEmail.trim() === ADMIN_CODE || rawRegNo.trim() === ADMIN_CODE)) {
    const saved = saveSession({ userId: "admin", role: "student", displayName: "Admin", email: "admin@boardprep.local", admin: true });
    return saved.ok ? { ok: true, direct: true } : saved;
  }
  const checked = validate(rawEmail, rawRegNo);
  if (!checked.ok) return checked;
  return authIsLive ? requestLive(checked.email, checked.regNo) : requestDemo(checked.email, checked.regNo);
}

function requestDemo(email: string, regNo: string, fallback = false): SignInResult {
  const now = Date.now();
  const sameUser = challenge?.email === email ? challenge : null;
  if (sameUser) {
    const wait = Math.ceil((sameUser.sentAt + RESEND_COOLDOWN_MS - now) / 1000);
    if (wait > 0) return { ok: false, field: "email", error: `Wait ${wait} seconds before asking for a new code.` };
    if (sameUser.sends >= MAX_SENDS) return { ok: false, field: "email", error: "Too many codes requested. Try again later." };
  }
  challenge = { email, regNo, code: makeCode(), expiresAt: now + OTP_TTL_MS, attempts: 0, sentAt: now, sends: (sameUser?.sends ?? 0) + 1, fallback };
  return { ok: true };
}

async function requestLive(email: string, regNo: string): Promise<SignInResult> {
  const now = Date.now();
  const before = readPending();
  const same = before?.email === email ? before : null;
  if (same) {
    const wait = Math.ceil((same.sentAt + RESEND_COOLDOWN_MS - now) / 1000);
    if (wait > 0) return { ok: false, field: "email", error: `Wait ${wait} seconds before asking for a new code.` };
    if (same.sends >= MAX_SENDS) return { ok: false, field: "email", error: "Too many codes requested. Try again later." };
  }
  const sb = supabase();
  // Is this email and number on the school's list? The same check is enforced again inside the database.
  const listed = await sb.rpc("can_sign_in", { p_email: email, p_reg_no: regNo });
  if (listed.error) {
    // PGRST202 means the database has no can_sign_in function yet: its tables have not been created.
    const notSetUp = listed.error.code === "PGRST202" || /could not find the function/i.test(listed.error.message ?? "");
    // A local copy keeps working with an on-screen demo code. A hosted build refuses, so nobody gets in unchecked.
    if (notSetUp && LOCAL_SHORTCUT) return requestDemo(email, regNo, true);
    return {
      ok: false,
      error: notSetUp
        ? "BoardPrep's database is not set up yet. Please tell the person who manages it."
        : "We could not check your details. Check your connection and try again.",
    };
  }
  if (!listed.data) {
    return { ok: false, field: "regNo", error: "We could not match that email and registration number. Check both, or ask your school." };
  }
  const sent = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, data: { reg_no: regNo } } });
  if (sent.error) {
    return { ok: false, error: sent.error.status === 429 ? "Too many codes requested. Wait a few minutes and try again." : "We could not send the code. Try again in a moment." };
  }
  writePending({ email, regNo, sentAt: now, sends: (same?.sends ?? 0) + 1 });
  return { ok: true };
}

// ---------------------------------------------------------------- the code screen
export function getChallenge() {
  if (authIsLive && !challenge) {
    const p = readPending();
    if (!p) return null;
    return {
      email: p.email,
      regNo: p.regNo,
      demoCode: undefined as string | undefined,
      fallback: false,
      codeLength: CODE_LENGTH,
      resendInSeconds: Math.max(0, Math.ceil((p.sentAt + RESEND_COOLDOWN_MS - Date.now()) / 1000)),
    };
  }
  if (!challenge) return null;
  return {
    email: challenge.email,
    regNo: challenge.regNo,
    demoCode: challenge.code as string | undefined,
    fallback: challenge.fallback ?? false,
    codeLength: challenge.code.length,
    resendInSeconds: Math.max(0, Math.ceil((challenge.sentAt + RESEND_COOLDOWN_MS - Date.now()) / 1000)),
  };
}

function nameFromEmail(email: string) {
  const local = email.split("@")[0].replace(/[^a-zA-Z]+/g, " ").trim();
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "Student";
}

// ---------------------------------------------------------------- step 2: check the code
export async function verifyOtp(code: string): Promise<Result> {
  if (challenge) return verifyDemo(code); // a demo code is waiting (demo mode, or the live fallback)
  return authIsLive ? verifyLive(code) : verifyDemo(code);
}

function verifyDemo(code: string): Result {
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
  const role: DemoRole = "student";
  const session: DemoSession = { userId: `demo-${challenge.email}`, role, displayName: nameFromEmail(challenge.email), email: challenge.email, regNo: challenge.regNo };
  challenge = null; // single use
  return saveSession(session);
}

async function verifyLive(code: string): Promise<Result> {
  const pending = readPending();
  if (!pending) return { ok: false, error: "Start again and request a new code." };
  const sb = supabase();
  const { data, error } = await sb.auth.verifyOtp({ email: pending.email, token: code.trim(), type: "email" });
  if (error || !data.user) return { ok: false, error: "That code is not right, or it has expired. Check it, or request a new one." };
  const session = await loadSession(data.user.id, pending.email);
  if (!session) {
    await sb.auth.signOut();
    return { ok: false, error: "Your account is not set up yet. Please ask your school." };
  }
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* nothing to clear */
  }
  return saveSession(session);
}

/** Builds the small session from the student's profile. The role comes from the database, never from the browser. */
async function loadSession(userId: string, email: string): Promise<DemoSession | null> {
  const { data } = await supabase().from("profiles").select("full_name, role, class_level, reg_no").eq("id", userId).maybeSingle();
  if (!data) return null;
  try {
    if (data.class_level === 10 || data.class_level === 12) localStorage.setItem(CLASS_KEY, String(data.class_level));
  } catch {
    /* the picker falls back to Class 10 */
  }
  return {
    userId,
    role: "student",
    displayName: data.full_name || nameFromEmail(email),
    email,
    regNo: data.reg_no ?? undefined,
    admin: data.role === "admin" || undefined,
  };
}

// ---------------------------------------------------------------- who is signed in
export function getSession(): DemoSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as DemoSession) : null;
  } catch {
    return null;
  }
}

/**
 * The signed-in person, checked properly. In live mode this asks Supabase whether the login is still valid
 * (it survives a new tab or a refresh) and rebuilds the small session when needed.
 */
export async function refreshSession(): Promise<DemoSession | null> {
  if (!authIsLive) return getSession();
  // The local shortcut and the demo fallback are not Supabase logins, so Supabase cannot vouch for them.
  const local = getSession();
  if (LOCAL_SHORTCUT && local && (local.userId === "admin" || local.userId.startsWith("demo-"))) return local;
  const { data } = await supabase().auth.getSession();
  const user = data.session?.user;
  if (!user) {
    clearLocal();
    return null;
  }
  const cached = getSession();
  if (cached && cached.userId === user.id) return cached;
  const session = await loadSession(user.id, user.email ?? "");
  if (!session) return null;
  saveSession(session);
  return session;
}

function clearLocal() {
  challenge = null;
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* nothing to clear */
  }
}

export function signOut() {
  clearLocal();
  if (authIsLive) void supabase().auth.signOut();
}
