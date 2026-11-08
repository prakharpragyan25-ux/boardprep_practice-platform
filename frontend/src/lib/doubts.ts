import { apiCall, getAccessToken } from "./apiAuth";

export type DoubtStatus = "open" | "pending" | "answered" | "closed" | "resolved" | "discarded";

export type Doubt = {
  id: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  createdAt: number;
  status: "open" | "answered";
  answer?: string | null;
  answeredAt?: number | null;
  answeredBy?: string | null;
  student?: { name: string | null; email: string | null };
};

export const DOUBT_MIN = 10;
export const DOUBT_MAX = 600;

type ServerList = { doubts: Doubt[] };

/** Returns empty array so no fake or stale localStorage cache is used. */
export function loadCachedDoubts(_userId?: string): Doubt[] {
  return [];
}

/** Fetches real doubts directly from the database API */
export async function loadDoubts(_userId?: string): Promise<Doubt[]> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<ServerList>("/api/doubts", token);
    return res && Array.isArray(res.doubts) ? res.doubts : [];
  } catch {
    return [];
  }
}

/** Creates a doubt directly in the database via the API */
export async function addDoubt(
  _userId: string,
  input: { classLevel: 10 | 12; subjectId: string; text: string }
): Promise<Doubt[]> {
  const token = await getAccessToken();
  const res = await apiCall<ServerList>("/api/doubts", token, { method: "POST", body: input });
  if (!res || !Array.isArray(res.doubts)) {
    throw new Error("Could not save doubt to database.");
  }
  return res.doubts;
}

/** Removes a doubt directly from the database */
export async function removeDoubt(_userId: string, id: string): Promise<Doubt[]> {
  const token = await getAccessToken();
  const res = await apiCall<ServerList>("/api/doubts", token, { method: "DELETE", body: { id } });
  return res && Array.isArray(res.doubts) ? res.doubts : [];
}

/** Loads all student doubts directly from the database for teacher/admin view */
export async function loadAllDoubts(): Promise<Doubt[]> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<ServerList>("/api/admin/doubts", token);
    if (res && Array.isArray(res.doubts)) {
      return res.doubts;
    }
  } catch (err) {
    console.error("loadAllDoubts /api/admin/doubts error:", err);
  }
  try {
    const fallback = await apiCall<ServerList>("/api/doubts?all=true", token);
    if (fallback && Array.isArray(fallback.doubts)) {
      return fallback.doubts;
    }
  } catch (err) {
    console.error("loadAllDoubts /api/doubts?all=true error:", err);
  }
  return [];
}

/** Answer & Resolve a doubt as teacher or admin directly in the database */
export async function resolveDoubtAction(id: string, answer: string): Promise<{ ok: boolean; doubt?: Doubt; error?: string }> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<{ doubt: Doubt }>("/api/admin/doubts", token, {
      method: "PATCH",
      body: { id, answer, action: "resolve", status: "resolved" },
    });
    return { ok: true, doubt: res?.doubt };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to resolve doubt." };
  }
}

/** Discard a doubt as teacher or admin directly in the database */
export async function discardDoubtAction(id: string, reason?: string): Promise<{ ok: boolean; doubt?: Doubt; error?: string }> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<{ doubt: Doubt }>("/api/admin/doubts", token, {
      method: "PATCH",
      body: { id, action: "discard", status: "discarded", reason: reason || "Discarded as invalid or spam" },
    });
    return { ok: true, doubt: res?.doubt };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to discard doubt." };
  }
}

export const createDoubt = addDoubt;
export const deleteDoubt = removeDoubt;
