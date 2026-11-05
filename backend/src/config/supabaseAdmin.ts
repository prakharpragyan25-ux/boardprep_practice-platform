import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * Server-only Supabase client using the service_role key. It bypasses Row Level Security, so every service
 * must check ownership/role itself. Never import this from client components.
 */
let admin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (admin) return admin;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new HttpError(503, "The server is not connected to the database.");
  }
  admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

/** An error that carries the HTTP status the handler should answer with. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const backendSupabaseConfigured: boolean = Boolean(
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
);

export type VerifiedUser = { userId: string;classLevel?: number; role: "student" | "admin" };

/** Pulls the token out of an `Authorization: Bearer <token>` header. */
export function bearerToken(header: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match ? match[1] : null;
}

/** Checks a Supabase access token and reads the user's role from `profiles`. Throws 401 when invalid. */
export async function verifyStudentToken(token: string | null): Promise<VerifiedUser> {
  if (!token) throw new HttpError(401, "Sign in to continue.");
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Your session is not valid. Sign in again.");
  const { data: profile } = await sb.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return { userId: data.user.id, role: profile?.role === "admin" ? "admin" : "student" };
}
