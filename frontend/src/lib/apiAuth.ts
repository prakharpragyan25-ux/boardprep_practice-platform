import { authIsLive, getSession } from "./auth";
import { supabase } from "./supabase";

export async function getAccessToken(): Promise<string | null> {
  const session = getSession();

  // 1. If live Supabase auth is running, only use the Supabase token if it matches
  // the current active user session (so a stale student token doesn't poison an admin/teacher session).
  if (authIsLive) {
    try {
      const { data } = await supabase().auth.getSession();
      const sbUser = data.session?.user;
      if (sbUser && session && sbUser.id === session.userId && data.session?.access_token) {
        return data.session.access_token;
      }
    } catch {
      // fallback to session checks
    }
  }

  // 2. Dev shortcut logins or admin keys: return mock tokens directly.
  if (session?.admin || session?.userId === "admin" || session?.userId === "admin-key") {
    return "dev-admin";
  }
  if (session?.role === "teacher" || session?.userId === "teacher-dev" || session?.userId === "teacher") {
    return "dev-teacher";
  }
  if (session?.role === "student" && (session?.userId === "demo-student" || session?.userId === "student")) {
    return "dev-student";
  }

  // 3. Fallback for preview mode or dev environment
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_LOGIN === "1") {
    return "dev-teacher";
  }

  return null;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function apiCall<T>(
  path: string,
  token: string,
  init: { method?: string; body?: unknown } = {}
): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    return null; // Offline or unreachable
  }

  const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ApiError(res.status, json.error ?? "Request failed. Please try again.");
  }
  return json as T;
}
