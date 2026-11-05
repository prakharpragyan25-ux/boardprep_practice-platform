import { apiCall, getAccessToken } from "./apiAuth";

/*
 * Doubts. When a Supabase session is live, doubts go through /api/doubts and are stored in `public.doubts`
 * (a teacher can answer them). The latest list is cached in localStorage for a quick first paint. In demo mode
 * (the local shortcut login) or when the network is down, everything stays in localStorage on this device.
 */
export type Doubt = {
  id: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  createdAt: number;
  status: "open" | "answered";
  answer?: string | null;
  answeredAt?: number | null;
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
    return Array.isArray(list) ? list.filter((d) => d && typeof d.id === "string" && typeof d.text === "string").map((d) => ({ ...d, status: d.status ?? "open" })) : [];
  } catch {
    return [];
  }
}

type ServerList = { doubts: Doubt[] };

export async function loadDoubts(userId: string): Promise<Doubt[]> {
  const token = await getAccessToken();
  if (token) {
    const res = await apiCall<ServerList>("/api/doubts", token);
    if (res) {
      save(userId, res.doubts);
      return res.doubts;
    }
  }
  return loadCachedDoubts(userId);
}

export async function addDoubt(userId: string, input: { classLevel: 10 | 12; subjectId: string; text: string }): Promise<Doubt[]> {
  const token = await getAccessToken();
  if (token) {
    const res = await apiCall<ServerList>("/api/doubts", token, { method: "POST", body: input });
    if (res) {
      save(userId, res.doubts);
      return res.doubts;
    }
  }
  const doubt: Doubt = {
    id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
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
    if (res) {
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
