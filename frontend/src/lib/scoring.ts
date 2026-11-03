import type { Question, QuestionResult, ScoreResult, TopicResult } from "./types";
import { chapterName } from "@/data/content";
import { supabase } from './supabase';

/*
 * Pure scoring functions with no React and no browser APIs.
 * When the backend is ready this logic moves to the server so answer keys
 * never reach the browser. See docs/architecture.md section 6.
 */

const normalise = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

/** Simulated check: every keyword must appear in the answer. Not real assessment. */
export function matchesKeywords(answer: string, keywords: string[]): boolean {
  const text = normalise(answer);
  return text.length > 0 && keywords.every((k) => text.includes(normalise(k)));
}

function scoreQuestion(question: Question, given: string | undefined): QuestionResult {
  const answered = given !== undefined && given.trim() !== "";
  let correct = false;
  let expected = "";
  let shown = "";

  if (question.type === "mcq") {
    const options = question.options ?? [];
    expected = options[question.correctOptionIndex ?? -1] ?? "";
    if (answered) {
      shown = options[Number(given)] ?? "";
      correct = Number(given) === question.correctOptionIndex;
    }
  } else {
    expected = question.sampleAnswer ?? "";
    if (answered) {
      shown = given as string;
      correct = matchesKeywords(shown, question.keywords ?? []);
    }
  }

  return {
    questionId: question.id,
    answered,
    correct,
    earned: correct ? question.marks : 0,
    marks: question.marks,
    given: shown,
    expected,
    simulated: question.type === "short-answer",
  };
}

export function scoreAttempt(
  testQuestions: Question[],
  answers: Record<string, string>,
): ScoreResult {
  const items = testQuestions.map((q) => scoreQuestion(q, answers[q.id]));
  const earned = items.reduce((sum, i) => sum + i.earned, 0);
  const total = items.reduce((sum, i) => sum + i.marks, 0);

  const byChapter = new Map<string, TopicResult>();
  testQuestions.forEach((q, index) => {
    const item = items[index];
    const row = byChapter.get(q.chapterId) ?? {
      chapterId: q.chapterId,
      name: chapterName(q.chapterId),
      earned: 0,
      total: 0,
      percentage: 0,
    };
    row.earned += item.earned;
    row.total += item.marks;
    byChapter.set(q.chapterId, row);
  });
  const topics = [...byChapter.values()].map((t) => ({
    ...t,
    percentage: t.total === 0 ? 0 : Math.round((t.earned / t.total) * 100),
  }));

  return {
    earned,
    total,
    percentage: total === 0 ? 0 : Math.round((earned / total) * 100),
    correct: items.filter((i) => i.correct).length,
    incorrect: items.filter((i) => i.answered && !i.correct).length,
    unanswered: items.filter((i) => !i.answered).length,
    items,
    topics,
  };
}

/** Topics below this percentage are suggested for revision. */
export const REVISION_THRESHOLD = 60;

export async function submitTestAttempt(testId: string, answers: Record<string, string>) {
  const { data, error } = await supabase().rpc('submit_test', {
    p_test_id: testId,
    p_answers: answers
  });

  if (error) {
    console.error('Submission failed:', error.message);
    throw error;
  }

  // Returns: { attempt_id, earned_marks, total_marks, percentage, items }
  return data;
}