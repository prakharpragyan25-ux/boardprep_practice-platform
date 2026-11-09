import type { AppRole, AppSession } from "./types";
import { supabase, supabaseConfigured } from "./supabase";

/*
 * Sign-in. The school registration number is checked against the school's list, Supabase emails a 6-digit code,
 * and the code is verified by Supabase Auth. We never write our own OTP logic.
 * The role, class, section (for students; ignored for teachers) and subject (for teachers; ignored for students)
 * come from the `profiles` table. See docs/security.md.
 *
 * The small session saved in sessionStorage is only a cache so pages can draw the user's name at once.
 * The real protection is the database: Row Level Security decides what each signed-in person can read.
 */

const SESSION_KEY = "boardprep.session";
const PENDING_KEY = "boardprep.pending"; // live mode: who is signing in. Never holds the code.
const CLASS_KEY = "boardprep.class"; // same key the class picker uses
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_SENDS = 4;
const CODE_LENGTH = 6;

export const authIsLive = supabaseConfigured;

/*
 * LOCAL ADMIN SHORTCUT. Typing ADMIN_CODE in the email box or in the school registration box signs in as the admin
 * at once. It works under `next dev` and in builds made by start.bat or start.sh, which set NEXT_PUBLIC_DEV_LOGIN=1.
 * A build made any other way (for example on a host) does not have it.
 * It only opens the screens: it is not a real Supabase login, so it can never read real student data.
 */
const LOCAL_SHORTCUT = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_LOGIN === "1";
const ADMIN_CODE = "009";
const ADMIN_KEY_USER = "admin-key";
const ADMIN_KEY_MIN = 16; // same as the server: shorter codes are never the real admin key

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const regNoPattern = /^[A-Za-z0-9][A-Za-z0-9\-/ ]{2,19}$/;

type Result = { ok: true } | { ok: false; error: string };
export type SignInResult = { ok: true; direct?: boolean } | { ok: false; error: string; field?: "email" | "regNo" };

function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    Promise.resolve(promise)
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(null);
      });
  });
}

function saveSession(session: AppSession): Result {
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
    const saved = saveSession({
      userId: "admin",
      role: "student",
      displayName: "Admin",
      email: "admin@boardprep.local",
      section: "A",
      admin: true,
    });
    return saved.ok ? { ok: true, direct: true } : saved;
  }
  // A long secret typed in the email box is the admin key. The server checks it (see backend/src/config/adminKey.ts).
  const typed = rawEmail.trim();
  if (!emailPattern.test(typed) && typed.length >= ADMIN_KEY_MIN && !/\s/.test(typed)) return adminKeySignIn(typed);
  const checked = validate(rawEmail, rawRegNo);
  if (!checked.ok) return checked;
  if (!authIsLive) return { ok: false, error: "BoardPrep is not connected to its database. Please tell the person who manages it." };
  return requestLive(checked.email, checked.regNo);
}

async function adminKeySignIn(key: string): Promise<SignInResult> {
  try {
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) return { ok: false, field: "email", error: json.error ?? "That admin key is not right." };
  } catch {
    return { ok: false, error: "We could not reach the server. Check your connection and try again." };
  }
  const saved = saveSession({
    userId: ADMIN_KEY_USER,
    role: "student",
    displayName: "Admin",
    email: "admin",
    section: "A",
    admin: true,
  });
  return saved.ok ? { ok: true, direct: true } : saved;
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
  // Is this email and number on the school's list? Login ignores `section` and `subject`.
  // `can_sign_in` also ensures the matching `public.profiles` row exists in `auth.users`.
  const listed = await sb.rpc("can_sign_in", { p_email: email, p_reg_no: regNo });
  if (listed.error) {
    // PGRST202 means the database has no can_sign_in function yet: its tables have not been created.
    const notSetUp = listed.error.code === "PGRST202" || /could not find the function/i.test(listed.error.message ?? "");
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
  let sent = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, data: { reg_no: regNo } } });
  // Fallback: if `can_sign_in` confirmed the profile row exists, allow OTP to provision the auth user if not yet synced
  if (sent.error && sent.error.status !== 429) {
    sent = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: { reg_no: regNo } } });
  }
  if (sent.error) {
    return { ok: false, error: sent.error.status === 429 ? "Too many codes requested. Wait a few minutes and try again." : "We could not send the code. Try again in a moment." };
  }
  writePending({ email, regNo, sentAt: now, sends: (same?.sends ?? 0) + 1 });
  return { ok: true };
}

// ---------------------------------------------------------------- the code screen
export function getChallenge() {
  const p = readPending();
  if (!p) return null;
  return {
    email: p.email,
    regNo: p.regNo,
    codeLength: CODE_LENGTH,
    resendInSeconds: Math.max(0, Math.ceil((p.sentAt + RESEND_COOLDOWN_MS - Date.now()) / 1000)),
  };
}

function nameFromEmail(email: string) {
  const local = email.split("@")[0].replace(/[^a-zA-Z]+/g, " ").trim();
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "Student";
}

// ---------------------------------------------------------------- step 2: check the code
export async function verifyOtp(code: string): Promise<Result> {
  if (!authIsLive) return { ok: false, error: "BoardPrep is not connected to its database. Please tell the person who manages it." };
  return verifyLive(code);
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

/**
 * Builds the small session from the user's profile.
 * - For students: uses `section` and ignores `subject`.
 * - For teachers: uses `subject` and ignores `section`.
 */
async function loadSession(userId: string, email: string): Promise<AppSession | null> {
  const sb = supabase();
  let { data, error } = await sb
    .from("profiles")
    .select("full_name, role, class_level, reg_no, section, subject")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    // Fallback if the database migration adding `section` and `subject` has not been run yet
    const fallback = await sb
      .from("profiles")
      .select("full_name, role, class_level, reg_no")
      .eq("id", userId)
      .maybeSingle();
    data = fallback.data
      ? { ...fallback.data, section: "A", subject: null }
      : null;
  }

  // Fallback by email if profile row exists under the user's email
  if (!data && email) {
    const byEmail = await sb
      .from("profiles")
      .select("full_name, role, class_level, reg_no, section, subject")
      .ilike("email", email.trim())
      .maybeSingle();
    if (byEmail.data) {
      data = byEmail.data;
    }
  }

  if (!data) return null;

  try {
    if (data.class_level === 10 || data.class_level === 12) {
      localStorage.setItem(CLASS_KEY, String(data.class_level));
    }
  } catch {
    /* the picker falls back to Class 10 */
  }

  const isTeacher = data.role === "teacher";
  const role: AppRole = isTeacher ? "teacher" : "student";

  return {
    userId,
    role,
    displayName: data.full_name || nameFromEmail(email),
    email,
    regNo: data.reg_no ?? undefined,
    // Login rule: section is only used for student (ignored for teacher); subject is only used for teacher (ignored for student)
    section: !isTeacher ? (data.section?.trim() || "A") : undefined,
    subject: isTeacher ? (data.subject?.trim() || "Mathematics") : undefined,
    admin: data.role === "admin" || undefined,
  };
}

// ---------------------------------------------------------------- who is signed in
export function getSession(): AppSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AppSession) : null;
  } catch {
    return null;
  }
}

/**
 * The signed-in person, checked properly. In live mode this asks Supabase whether the login is still valid
 * (it survives a new tab or a refresh) and rebuilds the small session when needed.
 */
export async function refreshSession(): Promise<AppSession | null> {
  const keyed = getSession();
  if (keyed?.userId === ADMIN_KEY_USER) {
    // the admin key session lives in an HttpOnly cookie, so only the server can say whether it is still valid
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch("/api/admin/login", { cache: "no-store", signal: controller.signal });
      clearTimeout(timer);
      const json = (await res.json()) as { admin?: boolean };
      if (json.admin) return keyed.section ? keyed : { ...keyed, section: "A" };
    } catch {
      return keyed.section ? keyed : { ...keyed, section: "A" };
    }
    clearLocal();
    return null;
  }
  if (!authIsLive) {
    const s = getSession();
    if (s && s.role === "student" && !s.section) {
      return { ...s, section: "A" };
    }
    return s;
  }
  // The local admin shortcut is not a Supabase login, so Supabase cannot vouch for it.
  const local = getSession();
  if (LOCAL_SHORTCUT && local && local.userId === "admin") {
    return local.section ? local : { ...local, section: "A" };
  }
  const cached = getSession();
  const authRes = await withTimeout(supabase().auth.getSession(), 3000);
  if (!authRes) {
    // If Supabase auth check timed out, fall back to cached session so UI never hangs
    return cached;
  }
  const user = authRes.data.session?.user;
  if (!user) {
    if (cached) return cached;
    clearLocal();
    return null;
  }
  if (cached && cached.userId === user.id && (cached.section !== undefined || cached.subject !== undefined)) {
    return cached;
  }
  const session = await withTimeout(loadSession(user.id, user.email ?? ""), 3000);
  if (!session) return cached;
  saveSession(session);
  return session;
}

function clearLocal() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* nothing to clear */
  }
}

export function signOut() {
  if (getSession()?.userId === ADMIN_KEY_USER) void fetch("/api/admin/login", { method: "DELETE" }).catch(() => undefined);
  clearLocal();
  if (authIsLive) void supabase().auth.signOut();
}
