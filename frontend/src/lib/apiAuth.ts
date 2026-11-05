import { authIsLive } from "./auth";
import { supabase } from "./supabase";

/** The signed-in student's Supabase access token, or null in demo/offline mode (no live session). */
export async function getAccessToken(): Promise<string | null> {
  if (!authIsLive) return null;
  try {
    const { data } = await supabase().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** Thrown when the server answered with an error the student should see. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Calls one of our API routes with the student's token. Returns null when the network is unreachable so the caller
 * can fall back to local storage; throws ApiError when the server refused the request.
 */
export async function apiCall<T>(path: string, token: string, init: { method?: string; body?: unknown } = {}): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${token}`, ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    return null;
  }
  const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new ApiError(res.status, json.error ?? "Something went wrong. Please try again.");
  return json as T;
}
