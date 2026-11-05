import { questions } from "@/data/content";
import { dailyQuestions } from "@/data/daily";

/*
 * Syllabus keyword matcher. It looks for the sample question that shares the most words with what the student
 * typed and returns that question's own explanation. It never makes up an answer. It is the fallback when no AI
 * key is set, and it also supplies grounding context for the AI model. Used by the server and by the offline
 * demo mode in the frontend, so there is a single copy.
 */
export type TutorCommand = "steps" | "explain" | null;
export type SyllabusEntry = { text: string; answer: string; classLevel: 10 | 12 };
export type SyllabusMatch = { entry: SyllabusEntry; score: number };

const pool: SyllabusEntry[] = [
  ...questions.flatMap((q) => {
    const answer = q.explanation ?? q.sampleAnswer;
    return answer ? [{ text: q.text, answer, classLevel: q.classLevel }] : [];
  }),
  ...dailyQuestions.map((q) => ({ text: q.text, answer: q.sampleAnswer, classLevel: q.classLevel })),
];

const SKIP = new Set(["the", "and", "for", "are", "was", "what", "why", "how", "does", "did", "with", "that", "this", "from", "into", "when", "which", "explain", "give", "tell", "about", "can", "you", "your", "its", "has", "have", "who", "not", "steps"]);
// words of 3 letters or more, plus short ones that hold a number (2x, 14), which carry the meaning in maths
export const wordsOf = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => (w.length >= 3 || /\d/.test(w)) && !SKIP.has(w));

/** Splits a leading `/steps` or `/explain` off the question. */
export function parseCommand(raw: string): { command: TutorCommand; question: string } {
  const m = /^\s*\/(steps|explain)\b\s*/i.exec(raw);
  if (!m) return { command: null, question: raw.trim() };
  return { command: m[1].toLowerCase() as "steps" | "explain", question: raw.slice(m[0].length).trim() };
}

/** Best-matching entries (score of 2 or more shared words) for the class, best first. */
export function findMatches(question: string, classLevel: 10 | 12, limit = 3): SyllabusMatch[] {
  const asked = new Set(wordsOf(question));
  const found: SyllabusMatch[] = [];
  for (const entry of pool) {
    if (entry.classLevel !== classLevel) continue;
    const have = new Set(wordsOf(entry.text));
    let score = 0;
    asked.forEach((w) => {
      if (have.has(w)) score += 1;
    });
    if (score >= 2) found.push({ entry, score });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Numbered steps: one per sentence of the explanation. */
export function formatSteps(answer: string): string {
  const parts = answer
    .split(/(?<=[.!?])\s+|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return answer;
  return parts.map((p, i) => `Step ${i + 1}: ${p}`).join("\n");
}

export type SyllabusReply = { text: string; matched: boolean };

export function answerFromSyllabus(question: string, classLevel: 10 | 12, command: TutorCommand = null): SyllabusReply {
  const best = findMatches(question, classLevel, 1)[0];
  if (!best) {
    return { matched: false, text: "I do not have a sample answer for that yet, so I will not guess. You can save it as a doubt for a teacher." };
  }
  let body = best.entry.answer;
  if (command === "steps") body = formatSteps(body);
  else if (command === "explain") body = `In simple words: ${body}`;
  return { matched: true, text: `${body}\n\nThis comes from the sample question: "${best.entry.text}"` };
}

/** A few starter questions for the chosen class. */
export function starterQuestions(classLevel: 10 | 12, count = 3): string[] {
  return pool.filter((e) => e.classLevel === classLevel).slice(0, count).map((e) => e.text);
}
