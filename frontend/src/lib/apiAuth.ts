import { authIsLive, getSession } from "./auth";
import { supabase } from "./supabase";

export async function getAccessToken(): Promise<string | null> {
  const session = getSession();
  if (session?.userId === "admin" || session?.userId === "admin-key") {
    return "admin";
  }

  // If connected to live Supabase, try getting the real JWT first
  if (authIsLive) {
    try {
      const result = await Promise.race([
        supabase().auth.getSession(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ]);
      const liveToken = result?.data.session?.access_token ?? null;
      if (liveToken) return liveToken;
    } catch {
      // Fall through to role fallback
    }
  }

  if (session?.admin || session?.role === "admin") {
    return "admin";
  }
  if (session?.role === "teacher") {
    return "teacher";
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
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    res = await fetch(path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    return null;
  }

  const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ApiError(res.status, json.error ?? "Request failed. Please try again.");
  }
  return json as T;
}