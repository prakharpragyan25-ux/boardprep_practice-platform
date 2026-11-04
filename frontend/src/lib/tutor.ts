import { questions } from "@/data/content";
import { dailyQuestions } from "@/data/daily";

/*
 * Starter tutor. No AI is connected yet. It only looks for the sample question that shares the most words with
 * what the student typed, and shows that question's own explanation. It never makes up an answer.
 *
 * When a real model is connected, keep the name askTutor and call a server route instead. The API key must
 * stay on the server (see docs/security.md), and answers should be checked against the syllabus before
 * students rely on them.
 */
export type TutorReply = { text: string; matched: boolean };

type Entry = { text: string; answer: string; classLevel: 10 | 12 };

const pool: Entry[] = [
  ...questions.flatMap((q) => {
    const answer = q.explanation ?? q.sampleAnswer;
    return answer ? [{ text: q.text, answer, classLevel: q.classLevel }] : [];
  }),
  ...dailyQuestions.map((q) => ({ text: q.text, answer: q.sampleAnswer, classLevel: q.classLevel })),
];

const SKIP = new Set(["the", "and", "for", "are", "was", "what", "why", "how", "does", "did", "with", "that", "this", "from", "into", "when", "which", "explain", "give", "tell", "about", "can", "you", "your", "its", "has", "have", "who", "not"]);
// words of 3 letters or more, plus short ones that hold a number (2x, 14), which carry the meaning in maths
const wordsOf = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => (w.length >= 3 || /\d/.test(w)) && !SKIP.has(w));

export function askTutor(question: string, classLevel: 10 | 12): TutorReply {
  const asked = new Set(wordsOf(question));
  let best: { entry: Entry; score: number } | null = null;
  for (const entry of pool) {
    if (entry.classLevel !== classLevel) continue;
    const have = new Set(wordsOf(entry.text));
    let score = 0;
    asked.forEach((w) => {
      if (have.has(w)) score += 1;
    });
    if (score >= 2 && (!best || score > best.score)) best = { entry, score };
  }
  if (best) {
    return {
      matched: true,
      text: `${best.entry.answer}\n\nThis comes from the sample question: "${best.entry.text}"`,
    };
  }
  return {
    matched: false,
    text: "I do not have a sample answer for that yet, and the AI tutor is not connected, so I will not guess.",
  };
}

/** A few starter questions for the chat, taken from the sample bank for the chosen class. */
export function starterQuestions(classLevel: 10 | 12, count = 3): string[] {
  return pool.filter((e) => e.classLevel === classLevel).slice(0, count).map((e) => e.text);
}
