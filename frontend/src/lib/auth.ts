import type { AppRole, AppSession } from "./types";
import { supabase, supabaseConfigured } from "./supabase";

/*
 * Sign-in. The school registration number is checked against the school's list, Supabase emails a 6-digit code,
 * and the code is verified by Supabase Auth. We never write our own OTP logic.
 * The role and class come from the `profiles` table. See docs/security.md.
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
 * LOCAL DEV SHORTCUTS.
 * - Typing 009 in the email or reg number box signs in as admin.
 * - Typing 008 or an email containing "teacher" signs in as teacher.
 * - Typing 007 or an email containing "student" signs in as student.
 * It works under `next dev` and in builds made by start.bat or start.sh, which set NEXT_PUBLIC_DEV_LOGIN=1.
 */
const LOCAL_SHORTCUT = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_LOGIN === "1";
const ADMIN_CODE = "009";
const TEACHER_CODE = "008";
const STUDENT_CODE = "007";
const ADMIN_KEY_USER = "admin-key";
const ADMIN_KEY_MIN = 16; // same as the server: shorter codes are never the real admin key

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const regNoPattern = /^[A-Za-z0-9][A-Za-z0-9\-/ ]{2,19}$/;

type Result = { ok: true } | { ok: false; error: string };
export type SignInResult = { ok: true; direct?: boolean } | { ok: false; error: string; field?: "email" | "regNo" };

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
    /* the code screen will ask the user to start again */
  }
}

// ---------------------------------------------------------------- step 1: ask for a code
export async function requestOtp(rawEmail: string, rawRegNo: string): Promise<SignInResult> {
  const trimmedEmail = rawEmail.trim();
  const trimmedRegNo = rawRegNo.trim();

  if (LOCAL_SHORTCUT) {
    if (trimmedEmail === ADMIN_CODE || trimmedRegNo === ADMIN_CODE) {
      const saved = saveSession({
        userId: "admin",
        role: "admin",
        displayName: "Admin",
        email: "admin@boardprep.local",
        admin: true,
        classLevel: null,
      });
      return saved.ok ? { ok: true, direct: true } : saved;
    }
    if (
      trimmedEmail === TEACHER_CODE ||
      trimmedRegNo === TEACHER_CODE ||
      trimmedEmail.toLowerCase().includes("teacher") ||
      trimmedRegNo.toLowerCase().includes("teacher")
    ) {
      try {
        localStorage.removeItem(CLASS_KEY);
      } catch {}
      const saved = saveSession({
        userId: "teacher-demo",
        role: "teacher",
        displayName: "Teacher",
        email: trimmedEmail.includes("@") ? trimmedEmail : "teacher@boardprep.local",
        classLevel: null,
      });
      return saved.ok ? { ok: true, direct: true } : saved;
    }
    if (
      trimmedEmail === STUDENT_CODE ||
      trimmedRegNo === STUDENT_CODE ||
      trimmedEmail.toLowerCase().includes("student") ||
      trimmedRegNo.toLowerCase().includes("student")
    ) {
      try {
        localStorage.setItem(CLASS_KEY, "10");
      } catch {}
      const saved = saveSession({
        userId: "student-demo",
        role: "student",
        displayName: "Student",
        email: trimmedEmail.includes("@") ? trimmedEmail : "student@boardprep.local",
        classLevel: 10,
      });
      return saved.ok ? { ok: true, direct: true } : saved;
    }
  }

  // A long secret typed in the email box is the admin key. The server checks it (see backend/src/config/adminKey.ts).
  if (!emailPattern.test(trimmedEmail) && trimmedEmail.length >= ADMIN_KEY_MIN && !/\s/.test(trimmedEmail)) {
    return adminKeySignIn(trimmedEmail);
  }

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
  const saved = saveSession({ userId: ADMIN_KEY_USER, role: "admin", displayName: "Admin", email: "admin", admin: true, classLevel: null });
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
  // Is this email and number on the school's list? The same check is enforced again inside the database.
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
  const sent = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, data: { reg_no: regNo } } });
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
 * Builds the session from the user's profile in the database.
 * The role is decided directly from the `role` column in the `profiles` table.
 * Class for Teacher is set to null, and class checking/storage is ONLY performed if role is student.
 */
async function loadSession(userId: string, email: string): Promise<AppSession | null> {
  const { data } = await supabase()
    .from("profiles")
    .select("full_name, role, class_level, reg_no")
    .eq("id", userId)
    .maybeSingle();

  if (!data) return null;

  // Decide role from profiles table role column
  const rawRole = (data.role || "").toLowerCase().trim();
  const role: AppRole = rawRole === "teacher" ? "teacher" : rawRole === "admin" ? "admin" : "student";

  // Class for Teacher should be set to null. Class checking should ONLY be done if role is student.
  let classLevel: 10 | 12 | null = null;
  if (role === "student") {
    if (data.class_level === 10 || data.class_level === 12) {
      classLevel = data.class_level;
      try {
        localStorage.setItem(CLASS_KEY, String(data.class_level));
      } catch {
        /* the picker falls back to Class 10 */
      }
    } else {
      classLevel = 10;
    }
  } else {
    // For teacher (or admin), class is set to null
    classLevel = null;
    try {
      localStorage.removeItem(CLASS_KEY);
    } catch {
      /* ignore */
    }
  }

  return {
    userId,
    role,
    displayName: data.full_name || (role === "teacher" ? "Teacher" : nameFromEmail(email)),
    email,
    regNo: data.reg_no ?? undefined,
    classLevel,
    admin: data.role === "admin" || undefined,
  };
}

// ---------------------------------------------------------------- who is signed in
export function getSession(): AppSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AppSession) : null;
  } catch {
    return null;
  }
}

/**
 * The signed-in person, checked properly. In live mode this asks Supabase whether the login is still valid
 * (it survives a new tab or a refresh) and rebuilds the session from the database `profiles` table.
 * This guarantees that client-side role manipulation is impossible.
 */
export async function refreshSession(): Promise<AppSession | null> {
  const keyed = getSession();
  if (keyed?.userId === ADMIN_KEY_USER) {
    // the admin key session lives in an HttpOnly cookie, so only the server can say whether it is still valid
    try {
      const res = await fetch("/api/admin/login", { cache: "no-store" });
      const json = (await res.json()) as { admin?: boolean };
      if (json.admin) return keyed;
    } catch {
      /* fall through: treat as signed out */
    }
    clearLocal();
    return null;
  }

  // The local shortcuts are not Supabase logins, so return the cached local session if present
  const local = getSession();
  if (
    LOCAL_SHORTCUT &&
    local &&
    (local.userId === "admin" || local.userId === "teacher-demo" || local.userId === "student-demo")
  ) {
    return local;
  }

  if (!authIsLive) return getSession();

  const { data } = await supabase().auth.getSession();
  const user = data.session?.user;
  if (!user) {
    clearLocal();
    return null;
  }

  // Always load from profiles table to ensure role and class_level reflect the source of truth
  const session = await loadSession(user.id, user.email ?? "");
  if (!session) return null;
  saveSession(session);
  return session;
}

function clearLocal() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    localStorage.removeItem(CLASS_KEY);
  } catch {
    /* nothing to clear */
  }
}

export function signOut() {
  if (getSession()?.userId === ADMIN_KEY_USER) void fetch("/api/admin/login", { method: "DELETE" }).catch(() => undefined);
  clearLocal();
  if (authIsLive) void supabase().auth.signOut();
}
