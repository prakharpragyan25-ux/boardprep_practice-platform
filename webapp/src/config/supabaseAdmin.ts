import "./rootEnv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hashCacheToken, serverCache } from "../lib/serverCache";

let admin: SupabaseClient | null = null;

function resolveSupabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

/** Supabase client using the service role key. Bypasses RLS, never send this key to the browser. */
export function getSupabaseAdmin(): SupabaseClient {
  if (admin) return admin;
  const url = resolveSupabaseUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new HttpError(
      500,
      "Backend database is not configured. Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

/** An error that carries the HTTP status the handler should answer with. */
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "HttpError";
  }
}

export const backendSupabaseConfigured: boolean = Boolean(
  resolveSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY
);

export type VerifiedUser = {
  userId: string;
  classLevel?: number;
  role: "student" | "teacher" | "admin";
  subject?: string;
};

/** Pulls the token out of an `Authorization: Bearer <token>` header. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match ? match[1] : null;
}

export function isDevShortcutAllowed(): boolean {
  return (
    !backendSupabaseConfigured ||
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_DEV_LOGIN === "1"
  );
}

/**
 * Verifies a JWT from a student, teacher, or admin, and looks up their profile row.
 * Uses a short server-side cache (30 s, no stale serving) so a role change or suspension
<<<<<<< HEAD:webapp/src/config/supabaseAdmin.ts
 * takes effect quickly.
=======
 * takes effect quickly. The role is cached, so longer windows would let a demoted or
 * suspended user keep their old privileges.
 * Throws HttpError(401) on invalid tokens.
>>>>>>> main:backend/src/config/supabaseAdmin.ts
 */
export async function verifyStudentToken(jwt: string | null): Promise<VerifiedUser> {
  if (!jwt) throw new HttpError(401, "Sign in to use this feature.");

  if (isDevShortcutAllowed()) {
    // Dev & local admin shortcut bypass
    if (jwt === "admin" || jwt === "009" || jwt === "dev-admin-009" || jwt === "admin-key") {
      return {
        userId: "admin",
        role: "admin",
      };
    }

    // Dev & local teacher bypass
    if (jwt === "teacher") {
      return {
        userId: "teacher",
        role: "teacher",
      };
    }
  }

  const cacheKey = `auth:token:${hashCacheToken(jwt)}`;
  return serverCache.getOrFetch<VerifiedUser>(
    cacheKey,
    async () => {
      const client = getSupabaseAdmin();
      const { data: authUser, error: authError } = await client.auth.getUser(jwt);
      if (authError || !authUser.user) {
        throw new HttpError(401, "Your sign-in has expired. Please sign in again.");
      }
      let { data: profile, error: profileError } = await client
        .from("profiles")
        .select("role, class_level, subject")
        .eq("id", authUser.user.id)
        .maybeSingle();

      if (profileError) {
        const fallback = await client
          .from("profiles")
          .select("role, class_level")
          .eq("id", authUser.user.id)
          .maybeSingle();
        if (fallback.error) throw fallback.error;
        profile = fallback.data ? { ...fallback.data, subject: null } : null;
      }

      const rawRole = profile?.role;
      const role: "student" | "teacher" | "admin" =
        rawRole === "teacher" || rawRole === "admin" ? rawRole : "student";

      return {
        userId: authUser.user.id,
        classLevel: profile?.class_level ?? undefined,
        role,
        subject: profile?.subject ? String(profile.subject) : undefined,
      };
    },
    {
      ttlMs: 30 * 1000,
      staleWhileRevalidateMs: 0,
      tags: ["auth", "users"],
    }
  );
}

export const supabaseIsConfigured = backendSupabaseConfigured;
