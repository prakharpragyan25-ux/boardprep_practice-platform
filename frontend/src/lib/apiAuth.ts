import { authIsLive, getSession } from "./auth";
import { supabase } from "./supabase";

export async function getAccessToken(): Promise<string | null> {
  const session = getSession();
  if (session?.admin || session?.userId === "admin" || session?.userId === "admin-key") {
    return "admin";
  }
  if (session?.role === "teacher") {
    return "teacher";
  }
  if (authIsLive) {
    try {
      const { data } = await supabase().auth.getSession();
      if (data.session?.access_token) {
        return data.session.access_token;
      }
    } catch {
      // ignore
    }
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
  token?: string | null,
  init: { method?: string; body?: unknown } = {}
): Promise<T | null> {
  const effectiveToken = token ?? (await getAccessToken());
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      headers: {
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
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
