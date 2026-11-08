import { apiCall, getAccessToken } from "./apiAuth";

/*
 * Doubts workflow.
 * Students post doubts, which are stored in `public.doubts`.
 * Teachers & Admins review pending/open doubts, provide answers (marking them resolved), or discard invalid ones.
 * Students view their personal doubt history and see teacher responses with exact timestamps.
 */
export type DoubtStatus = "open" | "pending" | "answered" | "closed" | "resolved" | "discarded";

export type Doubt = {
  id: string;
  studentId?: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  createdAt: number;
  status: DoubtStatus;
  answer?: string | null;
  answeredAt?: number | null;
  answeredBy?: string | null;
  student?: {
    name: string | null;
    email: string | null;
    regNo?: string | null;
    section?: string | null;
  };
};

export const DOUBT_MIN = 10;
export const DOUBT_MAX = 600;

const MAX_KEPT = 100;
const key = (userId: string) => `boardprep.doubts.${userId}`;

function save(userId: string, list: Doubt[]) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(list.slice(0, MAX_KEPT)));
  } catch {
    /* not remembered, the list on screen still works */
  }
}

/** Reads the device cache (instant). Use loadDoubts for the up-to-date list. */
export function loadCachedDoubts(userId: string): Doubt[] {
  try {
    const raw = localStorage.getItem(key(userId));
    const list = raw ? (JSON.parse(raw) as Doubt[]) : [];
    return Array.isArray(list)
      ? list
          .filter((d) => d && typeof d.id === "string" && typeof d.text === "string")
          .map((d) => ({ ...d, status: d.status ?? "open" }))
      : [];
  } catch {
    return [];
  }
}

type ServerList = { doubts: Doubt[] };

/** Loads doubts for the signed-in student (strictly filtered by studentId on server). */
export async function loadDoubts(userId: string): Promise<Doubt[]> {
  const token = await getAccessToken();
  if (token) {
    const res = await apiCall<ServerList>("/api/doubts", token);
    if (res && Array.isArray(res.doubts)) {
      save(userId, res.doubts);
      return res.doubts;
    }
  }
  return loadCachedDoubts(userId);
}

export async function addDoubt(
  userId: string,
  input: { classLevel: 10 | 12; subjectId: string; text: string }
): Promise<Doubt[]> {
  const token = await getAccessToken();
  if (token) {
    const res = await apiCall<ServerList>("/api/doubts", token, { method: "POST", body: input });
    if (res && Array.isArray(res.doubts)) {
      save(userId, res.doubts);
      return res.doubts;
    }
  }
  const doubt: Doubt = {
    id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    studentId: userId,
    classLevel: input.classLevel,
    subjectId: input.subjectId,
    text: input.text.trim().slice(0, DOUBT_MAX),
    createdAt: Date.now(),
    status: "open",
  };
  const next = [doubt, ...loadCachedDoubts(userId)].slice(0, MAX_KEPT);
  save(userId, next);
  return next;
}

export async function removeDoubt(userId: string, id: string): Promise<Doubt[]> {
  const token = await getAccessToken();
  if (token) {
    const res = await apiCall<ServerList>("/api/doubts", token, { method: "DELETE", body: { id } });
    if (res && Array.isArray(res.doubts)) {
      save(userId, res.doubts);
      return res.doubts;
    }
  }
  const next = loadCachedDoubts(userId).filter((d) => d.id !== id);
  save(userId, next);
  return next;
}

export const createDoubt = addDoubt;
export const deleteDoubt = removeDoubt;

// ============================================================================
// Teacher & Admin workflow functions
// ============================================================================

/** Fetches real doubts for teachers. By default fetches active/unresolved doubts (open/pending). */
export async function fetchTeacherDoubts(options?: { activeOnly?: boolean; classLevel?: number }): Promise<Doubt[]> {
  const token = await getAccessToken();
  const queryParts: string[] = [];
  if (options?.activeOnly !== false) queryParts.push("active=true");
  if (options?.classLevel) queryParts.push(`classLevel=${options.classLevel}`);
  const queryStr = queryParts.length > 0 ? `?${queryParts.join("&")}` : "";

  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`/api/admin/doubts${queryStr}`, {
    method: "GET",
    cache: "no-store",
    headers,
  });

  const json = (await res.json().catch(() => ({}))) as { doubts?: Doubt[]; error?: string };
  if (!res.ok) {
    throw new Error(json.error ?? "Failed to fetch doubts.");
  }
  return json.doubts ?? [];
}

/** Submits an answer for a doubt, recording timestamp and marking it resolved/closed. */
export async function submitDoubtAnswer(
  doubtId: string,
  answer: string,
  status: "resolved" | "closed" | "answered" = "resolved"
): Promise<Doubt> {
  const token = await getAccessToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch("/api/admin/doubts", {
    method: "PATCH",
    headers,
    body: JSON.stringify({ id: doubtId, answer: answer.trim(), status }),
  });

  const json = (await res.json().catch(() => ({}))) as { doubt?: Doubt; error?: string };
  if (!res.ok) {
    throw new Error(json.error ?? "Could not save answer.");
  }
  return json.doubt!;
}

/** Discards an invalid/joke doubt, immediately marking it discarded. */
export async function discardTeacherDoubt(doubtId: string): Promise<boolean> {
  const token = await getAccessToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch("/api/admin/doubts", {
    method: "PATCH",
    headers,
    body: JSON.stringify({ id: doubtId, action: "discard" }),
  });

  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(json.error ?? "Could not discard doubt.");
  }
  return Boolean(json.ok);
}
