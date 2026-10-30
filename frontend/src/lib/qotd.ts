import { dailyQuestions, type DailyQuestion } from "@/data/daily";

const DAY_MS = 86_400_000;
export const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / DAY_MS);

/** One fixed question per calendar day for the chosen class. Undefined when the class has none yet. */
export function todaysQuestion(classLevel: 10 | 12): DailyQuestion | undefined {
  const pool = dailyQuestions.filter((q) => q.classLevel === classLevel);
  return pool.length === 0 ? undefined : pool[dayNumber() % pool.length];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

/*
 * Simulated check. It counts how many key ideas appear in the answer.
 * It does not understand meaning and is not real assessment.
 */
export function checkAnswer(answer: string, q: DailyQuestion) {
  const text = norm(answer);
  const hits = q.concepts.filter((group) => group.some((w) => text.includes(norm(w)))).length;
  return { ok: hits >= q.need, hits, total: q.concepts.length };
}