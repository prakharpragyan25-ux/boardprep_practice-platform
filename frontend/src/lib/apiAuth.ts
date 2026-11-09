import { authIsLive } from "./auth";
import { supabase } from "./supabase";
// If getSession is imported from a session module, ensure it's included:
// import { getSession } from "./session";

export async function getAccessToken(): Promise<string | null> {
  // 1. Check for mock/dev/admin/teacher session roles first (from main)
  const session = typeof getSession === "function" ? getSession() : null;
  if (session?.admin || session?.userId === "admin" || session?.userId === "admin-key") {
    return "admin";
  }
  if (session?.role === "teacher") {
    return "teacher";
  }

  // 2. Fall back to live Supabase session with timeout safety (from teacher/mock)
  if (!authIsLive) return null;
  
  try {
    const result = await Promise.race([
      supabase().auth.getSession(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
    if (!result) return null;
    return result.data.session?.access_token ?? null;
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
  token?: string | null,
  init: { method?: string; body?: unknown } = {}
): Promise<T | null> {
  const effectiveToken = token ?? (await getAccessToken());
  let res: Response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    res = await fetch(path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      headers: {
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    return null; // Offline or unreachable
  }

  const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ApiError(res.status, json.error ?? "Request failed. Please try again.");
  }
  return json as T;
}