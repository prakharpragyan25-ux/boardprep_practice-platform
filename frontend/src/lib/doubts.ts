/*
 * TEMPORARY doubt storage. Doubts are kept in this browser only, per student. When the database is ready,
 * keep these function names and move the work to a `doubts` table with Row Level Security, so each student
 * only sees their own doubts and teachers see the ones for their class. See docs/database-plan.md.
 */
export type Doubt = {
  id: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  createdAt: number;
  status: "open";
};

export const DOUBT_MIN = 10;
export const DOUBT_MAX = 600;

const MAX_KEPT = 100;
const key = (userId: string) => `boardprep.doubts.${userId}`;

function save(userId: string, list: Doubt[]) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(list));
  } catch {
    /* not remembered, the list on screen still works */
  }
}

export function loadDoubts(userId: string): Doubt[] {
  try {
    const raw = localStorage.getItem(key(userId));
    const list = raw ? (JSON.parse(raw) as Doubt[]) : [];
    return Array.isArray(list) ? list.filter((d) => d && typeof d.id === "string" && typeof d.text === "string") : [];
  } catch {
    return [];
  }
}

export function addDoubt(userId: string, input: { classLevel: 10 | 12; subjectId: string; text: string }): Doubt[] {
  const doubt: Doubt = {
    id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    classLevel: input.classLevel,
    subjectId: input.subjectId,
    text: input.text.trim().slice(0, DOUBT_MAX),
    createdAt: Date.now(),
    status: "open",
  };
  const next = [doubt, ...loadDoubts(userId)].slice(0, MAX_KEPT);
  save(userId, next);
  return next;
}

export function removeDoubt(userId: string, id: string): Doubt[] {
  const next = loadDoubts(userId).filter((d) => d.id !== id);
  save(userId, next);
  return next;
}
