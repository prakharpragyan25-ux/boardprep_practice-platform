import { getAccessToken } from "./apiAuth";
import type { Attempt, Subject, Test } from "./types";

/**
 * Fetches published mock/revision tests and subjects from the backend database (`/api/mocks`).
 */
export async function fetchMocks(filters?: {
  classLevel?: 10 | 12;
  type?: "mock" | "revision";
  subjectId?: string;
}): Promise<{ tests: Test[]; subjects: Subject[] }> {
  const params = new URLSearchParams();
  if (filters?.classLevel) params.set("classLevel", String(filters.classLevel));
  if (filters?.type) params.set("type", filters.type);
  if (filters?.subjectId) params.set("subjectId", filters.subjectId);

  const qs = params.toString();
  const url = qs ? `/api/mocks?${qs}` : "/api/mocks";

  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as {
    tests?: Test[];
    subjects?: Subject[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error ?? "Could not load tests from the server. Please try again.");
  }
  return {
    tests: json.tests ?? [],
    subjects: json.subjects ?? [],
  };
}

/**
 * Fetches a single test and its ordered public questions from `/api/mocks/[testId]`.
 */
export async function fetchMockById(testId: string): Promise<Test> {
  const res = await fetch(`/api/mocks/${encodeURIComponent(testId)}`, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as { test?: Test; error?: string };
  if (!res.ok || !json.test) {
    throw new Error(json.error ?? "Could not load this test.");
  }
  return json.test;
}

/**
 * Submits a student's answers to `/api/mocks/[testId]/submit` for server-side scoring and persistence.
 */
export async function submitMockTest(
  testId: string,
  answers: Record<string, string>
): Promise<Attempt> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Sign in to submit your test and save your result.");
  }

  const res = await fetch(`/api/mocks/${encodeURIComponent(testId)}/submit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ answers }),
  });

  const json = (await res.json().catch(() => ({}))) as { attempt?: Attempt; error?: string };
  if (!res.ok || !json.attempt) {
    throw new Error(json.error ?? "Could not submit your test. Please try again.");
  }
  return json.attempt;
}

/**
 * Fetches all submitted test attempts for the signed-in student from `/api/results`.
 */
export async function fetchResults(): Promise<Attempt[]> {
  const token = await getAccessToken();
  if (!token) return [];

  const res = await fetch("/api/results", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { attempts?: Attempt[]; error?: string };
  if (!res.ok) {
    throw new Error(json.error ?? "Could not load your results.");
  }
  return json.attempts ?? [];
}

/**
 * Fetches a single submitted test attempt and its per-question review from `/api/results/[attemptId]`.
 */
export async function fetchResultById(attemptId: string): Promise<Attempt | null> {
  const token = await getAccessToken();
  if (!token) return null;

  const res = await fetch(`/api/results/${encodeURIComponent(attemptId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  const json = (await res.json().catch(() => ({}))) as { attempt?: Attempt; error?: string };
  if (!res.ok) {
    throw new Error(json.error ?? "Could not load this result.");
  }
  return json.attempt ?? null;
}
