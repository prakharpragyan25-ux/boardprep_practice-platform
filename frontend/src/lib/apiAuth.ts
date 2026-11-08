import { authIsLive, getSession } from "./auth";
import { supabase } from "./supabase";

export async function getAccessToken(): Promise<string | null> {
  const session = getSession();
  if (session?.admin && (session.userId === "admin" || session.userId === "admin-key")) {
    try {
      if (authIsLive) {
        const { data } = await supabase().auth.getSession();
        if (data.session?.access_token) return data.session.access_token;
      }
    } catch {
      // fallback to dev admin
    }
    return "dev-admin";
  }

  if (!authIsLive) return null;
  try {
    const { data } = await supabase().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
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
