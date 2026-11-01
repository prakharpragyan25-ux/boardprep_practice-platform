import { questions as baseQuestions, tests as baseTests } from "@/data/content";
import type { Question, Test } from "./types";

/*
 * The question bank and tests that both teachers and students see.
 * Sample content comes from data/content.ts. Anything a teacher adds, edits or publishes is kept
 * in this browser only. When Supabase is ready, replace the read and write functions below with
 * database calls and keep the same names, so the pages do not change. See docs/database-plan.md.
 */
const KEY_Q = "boardprep.teacher.questions";
const KEY_T = "boardprep.teacher.tests";
const KEY_OFF = "boardprep.teacher.unpublished";
export const CATALOG_EVENT = "boardprep:catalog";

export type CatalogTest = Test & { published: boolean; custom: boolean };
export type Catalog = { questions: Question[]; tests: CatalogTest[] };
type StoredTest = Test & { published?: boolean };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(CATALOG_EVENT));
    return true;
  } catch {
    return false;
  }
}

export const staticCatalog = (): Catalog => ({
  questions: baseQuestions,
  tests: baseTests.map((t) => ({ ...t, published: true, custom: false })),
});

export function loadCatalog(): Catalog {
  const byId = new Map(baseQuestions.map((q) => [q.id, q]));
  read<Question[]>(KEY_Q, []).forEach((q) => byId.set(q.id, q));
  const off = new Set(read<string[]>(KEY_OFF, []));
  const custom = read<StoredTest[]>(KEY_T, []).map((t) => ({ ...t, published: t.published ?? false, custom: true }));
  return {
    questions: [...byId.values()],
    tests: [...baseTests.map((t) => ({ ...t, published: !off.has(t.id), custom: false })), ...custom],
  };
}

export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function saveQuestion(q: Question): boolean {
  const list = read<Question[]>(KEY_Q, []);
  const i = list.findIndex((x) => x.id === q.id);
  if (i >= 0) list[i] = q;
  else list.push(q);
  return write(KEY_Q, list);
}

/** Only questions a teacher added can be deleted. Tests lose the deleted question. */
export function deleteQuestion(id: string): boolean {
  const tests = read<StoredTest[]>(KEY_T, [])
    .map((t) => ({ ...t, questionIds: t.questionIds.filter((x) => x !== id) }))
    .filter((t) => t.questionIds.length > 0);
  write(KEY_T, tests);
  return write(KEY_Q, read<Question[]>(KEY_Q, []).filter((q) => q.id !== id));
}

export function saveTest(test: StoredTest): boolean {
  const list = read<StoredTest[]>(KEY_T, []);
  const i = list.findIndex((x) => x.id === test.id);
  if (i >= 0) list[i] = test;
  else list.push(test);
  return write(KEY_T, list);
}

export function setPublished(id: string, published: boolean): boolean {
  const customs = read<StoredTest[]>(KEY_T, []);
  const i = customs.findIndex((t) => t.id === id);
  if (i >= 0) {
    customs[i] = { ...customs[i], published };
    return write(KEY_T, customs);
  }
  const off = new Set(read<string[]>(KEY_OFF, []));
  if (published) off.delete(id);
  else off.add(id);
  return write(KEY_OFF, [...off]);
}

/** Only tests a teacher built can be deleted. */
export function deleteTest(id: string): boolean {
  return write(KEY_T, read<StoredTest[]>(KEY_T, []).filter((t) => t.id !== id));
}

export const marksOf = (test: Test, q: Question) => test.marks?.[q.id] ?? q.marks;

/** The test's questions with this test's marks applied. */
export function testQuestions(test: Test, byId: (id: string) => Question | undefined): Question[] {
  return test.questionIds
    .map(byId)
    .filter((q): q is Question => Boolean(q))
    .map((q) => ({ ...q, marks: marksOf(test, q) }));
}

export const testTotalMarks = (test: Test, byId: (id: string) => Question | undefined) =>
  testQuestions(test, byId).reduce((sum, q) => sum + q.marks, 0);