import { getSupabaseAdmin, HttpError, supabaseIsConfigured } from "../config/supabaseAdmin";
import {
  chapterName as sampleChapterName,
  questionById as sampleQuestionById,
  questions as sampleQuestions,
  subjectById as sampleSubjectById,
  tests as sampleTests,
} from "../data/content";
import type {
  Attempt,
  Question,
  QuestionResult,
  ScoreResult,
  Test,
  TopicResult,
} from "../lib/types";

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function matchesKeywords(answer: string, keywords: string[]): boolean {
  const text = normalise(answer);
  return text.length > 0 && keywords.every((k) => text.includes(normalise(k)));
}

function stripAnswerKey(q: Question): Question {
  return {
    id: q.id,
    classLevel: q.classLevel,
    subjectId: q.subjectId,
    chapterId: q.chapterId,
    chapterName: q.chapterName ?? sampleChapterName(q.chapterId),
    type: q.type,
    text: q.text,
    marks: q.marks,
    options: q.options ?? [],
    sourceYear: q.sourceYear,
    sourceLabel: q.sourceLabel,
  };
}

/** List published tests (with questions stripped of answer keys). Falls back to sample tests when Supabase is not configured. */
export async function listTests(filters?: {
  classLevel?: 10 | 12;
  type?: "mock" | "revision";
  subjectId?: string;
}): Promise<Test[]> {
  if (!supabaseIsConfigured) {
    return sampleTests
      .filter((t) => !filters?.classLevel || t.classLevel === filters.classLevel)
      .filter((t) => !filters?.type || t.type === filters.type)
      .filter((t) => !filters?.subjectId || t.subjectId === filters.subjectId)
      .map((t) => {
        const qs = t.questionIds
          .map((id) => sampleQuestionById(id))
          .filter((q): q is NonNullable<typeof q> => Boolean(q))
          .map(stripAnswerKey);
        return {
          ...t,
          subjectName: sampleSubjectById(t.subjectId)?.name ?? t.subjectId,
          totalMarks: qs.reduce((sum, q) => sum + q.marks, 0),
          questions: qs,
        };
      });
  }

  const db = getSupabaseAdmin();
  let query = db
    .from("tests")
    .select("id, title, class_level, subject_id, type, duration_minutes, is_published")
    .eq("is_published", true)
    .order("created_at", { ascending: true });

  if (filters?.classLevel !== undefined) query = query.eq("class_level", filters.classLevel);
  if (filters?.type !== undefined) query = query.eq("type", filters.type);
  if (filters?.subjectId !== undefined) query = query.eq("subject_id", filters.subjectId);

  const { data: testRows, error: testErr } = await query;
  if (testErr) throw testErr;
  const rows = testRows ?? [];
  if (rows.length === 0) return [];

  const testIds = rows.map((t) => String(t.id));
  const { data: tqRows, error: tqErr } = await db
    .from("test_questions")
    .select("test_id, question_id, question_order")
    .in("test_id", testIds)
    .order("question_order", { ascending: true });
  if (tqErr) throw tqErr;

  const questionIds = [
    ...new Set((tqRows ?? []).map((r) => String(r.question_id))),
  ];
  const qById = new Map<string, Question>();

  if (questionIds.length > 0) {
    const { data: qRows, error: qErr } = await db
      .from("questions")
      .select(
        "id, class_level, subject_id, chapter_id, type, text, marks, options, source_year, source_label"
      )
      .in("id", questionIds);
    if (qErr) throw qErr;

    const { data: chapRows } = await db.from("chapters").select("id, name");
    const chapMap = new Map<string, string>(
      (chapRows ?? []).map((c) => [String(c.id), String(c.name)])
    );

    for (const r of qRows ?? []) {
      const id = String(r.id);
      const chapterId = String(r.chapter_id);
      qById.set(id, {
        id,
        classLevel: (Number(r.class_level) === 12 ? 12 : 10) as 10 | 12,
        subjectId: String(r.subject_id),
        chapterId,
        chapterName: chapMap.get(chapterId) ?? sampleChapterName(chapterId),
        type: r.type === "short-answer" ? "short-answer" : "mcq",
        text: String(r.text),
        marks: Number(r.marks ?? 1),
        options: Array.isArray(r.options) ? r.options.map(String) : [],
        sourceYear: typeof r.source_year === "number" ? r.source_year : undefined,
        sourceLabel: r.source_label === "verified-pyq" ? "verified-pyq" : "sample",
      });
    }
  }

  return rows.map((row) => {
    const tId = String(row.id);
    const orderedIds = (tqRows ?? [])
      .filter((r) => String(r.test_id) === tId)
      .sort((a, b) => Number(a.question_order) - Number(b.question_order))
      .map((r) => String(r.question_id));

    const questions: Question[] = orderedIds
      .map((id) => qById.get(id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q));
    const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

    return {
      id: tId,
      title: String(row.title),
      classLevel: (Number(row.class_level) === 12 ? 12 : 10) as 10 | 12,
      subjectId: String(row.subject_id),
      subjectName: sampleSubjectById(String(row.subject_id))?.name ?? String(row.subject_id),
      type: row.type === "revision" ? "revision" : "mock",
      durationMinutes: Number(row.duration_minutes ?? 60),
      questionIds: questions.map((q) => q.id),
      totalMarks,
      questions,
    };
  });
}

/** Fetch a single test by ID with its ordered questions (without answer keys). */
export async function getTestById(testId: string): Promise<Test> {
  if (!supabaseIsConfigured) {
    const sample = sampleTests.find((t) => t.id === testId);
    if (!sample) throw new HttpError(404, "Test not found.");
    const questions: Question[] = sample.questionIds
      .map((id) => sampleQuestionById(id))
      .filter((q): q is NonNullable<typeof q> => Boolean(q))
      .map(stripAnswerKey);
    return {
      ...sample,
      subjectName: sampleSubjectById(sample.subjectId)?.name ?? sample.subjectId,
      totalMarks: questions.reduce((sum, q) => sum + q.marks, 0),
      questions,
    };
  }

  const db = getSupabaseAdmin();
  const { data: row, error: testErr } = await db
    .from("tests")
    .select("id, title, class_level, subject_id, type, duration_minutes, is_published")
    .eq("id", testId)
    .maybeSingle();

  if (testErr) throw testErr;
  if (!row) throw new HttpError(404, "Test not found.");

  const { data: tqRows, error: tqErr } = await db
    .from("test_questions")
    .select("question_id, question_order")
    .eq("test_id", testId)
    .order("question_order", { ascending: true });
  if (tqErr) throw tqErr;

  const orderedIds = (tqRows ?? []).map((r) => String(r.question_id));
  const qById = new Map<string, Question>();

  if (orderedIds.length > 0) {
    const { data: qRows, error: qErr } = await db
      .from("questions")
      .select(
        "id, class_level, subject_id, chapter_id, type, text, marks, options, source_year, source_label"
      )
      .in("id", orderedIds);
    if (qErr) throw qErr;

    const { data: chapRows } = await db.from("chapters").select("id, name");
    const chapMap = new Map<string, string>(
      (chapRows ?? []).map((c) => [String(c.id), String(c.name)])
    );

    for (const r of qRows ?? []) {
      const id = String(r.id);
      const chapterId = String(r.chapter_id);
      qById.set(id, {
        id,
        classLevel: (Number(r.class_level) === 12 ? 12 : 10) as 10 | 12,
        subjectId: String(r.subject_id),
        chapterId,
        chapterName: chapMap.get(chapterId) ?? sampleChapterName(chapterId),
        type: r.type === "short-answer" ? "short-answer" : "mcq",
        text: String(r.text),
        marks: Number(r.marks ?? 1),
        options: Array.isArray(r.options) ? r.options.map(String) : [],
        sourceYear: typeof r.source_year === "number" ? r.source_year : undefined,
        sourceLabel: r.source_label === "verified-pyq" ? "verified-pyq" : "sample",
      });
    }
  }

  const questions: Question[] = orderedIds
    .map((id) => qById.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));
  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

  return {
    id: String(row.id),
    title: String(row.title),
    classLevel: (Number(row.class_level) === 12 ? 12 : 10) as 10 | 12,
    subjectId: String(row.subject_id),
    subjectName: sampleSubjectById(String(row.subject_id))?.name ?? String(row.subject_id),
    type: row.type === "revision" ? "revision" : "mock",
    durationMinutes: Number(row.duration_minutes ?? 60),
    questionIds: questions.map((q) => q.id),
    totalMarks,
    questions,
  };
}

/** Score and persist a student's test submission on the server so answer keys stay private. */
export async function submitTestAttempt(
  studentId: string,
  testId: string,
  answers: Record<string, string>
): Promise<Attempt> {
  if (!supabaseIsConfigured) {
    const sample = sampleTests.find((t) => t.id === testId);
    if (!sample) throw new HttpError(404, "Test not found.");
    const orderedQIds = sample.questionIds;
    const items: QuestionResult[] = orderedQIds
      .map((qId): QuestionResult | null => {
        const q = sampleQuestionById(qId);
        if (!q) return null;
        const rawGiven = answers[qId];
        const answered = rawGiven !== undefined && String(rawGiven).trim() !== "";
        const options = q.options ?? [];
        let correct = false;
        let expected = "";
        let given = "";

        if (q.type === "mcq") {
          expected = options[q.correctOptionIndex ?? -1] ?? "";
          if (answered) {
            const asIdx = Number(rawGiven);
            if (!Number.isNaN(asIdx) && options[asIdx] !== undefined) {
              given = options[asIdx];
              correct = asIdx === q.correctOptionIndex;
            } else {
              given = String(rawGiven).trim();
              correct = given === expected;
            }
          }
        } else {
          expected = q.sampleAnswer ?? "";
          if (answered) {
            given = String(rawGiven).trim();
            correct = matchesKeywords(given, q.keywords ?? []);
          }
        }

        return {
          questionId: q.id,
          text: q.text,
          chapterId: q.chapterId,
          chapterName: sampleChapterName(q.chapterId),
          answered,
          correct,
          earned: correct ? q.marks : 0,
          marks: q.marks,
          given,
          expected,
          explanation: q.explanation,
          simulated: q.type === "short-answer",
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const earned = items.reduce((sum, i) => sum + i.earned, 0);
    const total = items.reduce((sum, i) => sum + i.marks, 0);
    const byChapter = new Map<string, TopicResult>();
    for (const item of items) {
      const chId = item.chapterId ?? "general";
      const row = byChapter.get(chId) ?? {
        chapterId: chId,
        name: item.chapterName ?? sampleChapterName(chId),
        earned: 0,
        total: 0,
        percentage: 0,
      };
      row.earned += item.earned;
      row.total += item.marks;
      byChapter.set(chId, row);
    }
    const topics = [...byChapter.values()].map((t) => ({
      ...t,
      percentage: t.total === 0 ? 0 : Math.round((t.earned / t.total) * 100),
    }));

    const result: ScoreResult = {
      earned,
      total,
      percentage: total === 0 ? 0 : Math.round((earned / total) * 100),
      correct: items.filter((i) => i.correct).length,
      incorrect: items.filter((i) => i.answered && !i.correct).length,
      unanswered: items.filter((i) => !i.answered).length,
      items,
      topics,
    };

    return {
      id: `a${Date.now()}`,
      testId,
      answers,
      result,
      submittedAt: new Date().toISOString(),
    };
  }

  const db = getSupabaseAdmin();
  const { data: tqRows, error: tqErr } = await db
    .from("test_questions")
    .select("question_id, question_order")
    .eq("test_id", testId)
    .order("question_order", { ascending: true });
  if (tqErr) throw tqErr;
  const tqList = tqRows ?? [];
  if (tqList.length === 0) throw new HttpError(404, "Test questions not found.");

  const orderedQIds = tqList.map((r) => String(r.question_id));
  const { data: qRows, error: qErr } = await db
    .from("questions")
    .select("id, chapter_id, type, text, marks, options")
    .in("id", orderedQIds);
  if (qErr) throw qErr;

  const { data: ansRows, error: ansErr } = await db
    .from("question_answers")
    .select("question_id, correct_option_index, keywords, sample_answer, explanation")
    .in("question_id", orderedQIds);
  if (ansErr) throw ansErr;

  const { data: chapRows } = await db.from("chapters").select("id, name");
  const chapMap = new Map<string, string>(
    (chapRows ?? []).map((c) => [String(c.id), String(c.name)])
  );

  const qMap = new Map((qRows ?? []).map((q) => [String(q.id), q]));
  const aMap = new Map((ansRows ?? []).map((a) => [String(a.question_id), a]));

  const items: QuestionResult[] = orderedQIds
    .map((qId): QuestionResult | null => {
      const q = qMap.get(qId);
      if (!q) return null;
      const ans = aMap.get(qId);
      const options = Array.isArray(q.options) ? q.options.map(String) : [];
      const marks = Number(q.marks ?? 1);
      const chapterId = String(q.chapter_id);
      const chapterName = chapMap.get(chapterId) ?? sampleChapterName(chapterId);
      const rawGiven = answers[qId];
      const answered = rawGiven !== undefined && String(rawGiven).trim() !== "";

      let correct = false;
      let expected = "";
      let given = "";

      if (q.type === "mcq") {
        const correctIdx = typeof ans?.correct_option_index === "number" ? ans.correct_option_index : -1;
        expected = options[correctIdx] ?? "";
        if (answered) {
          const asIdx = Number(rawGiven);
          if (!Number.isNaN(asIdx) && options[asIdx] !== undefined) {
            given = options[asIdx];
            correct = asIdx === correctIdx;
          } else {
            given = String(rawGiven).trim();
            correct = given === expected;
          }
        }
      } else {
        expected = ans?.sample_answer ? String(ans.sample_answer) : "";
        const kw = Array.isArray(ans?.keywords) ? ans.keywords.map(String) : [];
        if (answered) {
          given = String(rawGiven).trim();
          correct = matchesKeywords(given, kw);
        }
      }

      return {
        questionId: qId,
        text: String(q.text),
        chapterId,
        chapterName,
        answered,
        correct,
        earned: correct ? marks : 0,
        marks,
        given,
        expected,
        explanation: ans?.explanation ? String(ans.explanation) : undefined,
        simulated: q.type === "short-answer",
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const earned = items.reduce((sum, i) => sum + i.earned, 0);
  const total = items.reduce((sum, i) => sum + i.marks, 0);
  const percentage = total === 0 ? 0 : Math.round((earned / total) * 100);
  const correct = items.filter((i) => i.correct).length;
  const incorrect = items.filter((i) => i.answered && !i.correct).length;
  const unanswered = items.filter((i) => !i.answered).length;

  const byChapter = new Map<string, TopicResult>();
  for (const item of items) {
    const chId = item.chapterId ?? "general";
    const row = byChapter.get(chId) ?? {
      chapterId: chId,
      name: item.chapterName ?? sampleChapterName(chId),
      earned: 0,
      total: 0,
      percentage: 0,
    };
    row.earned += item.earned;
    row.total += item.marks;
    byChapter.set(chId, row);
  }
  const topics = [...byChapter.values()].map((t) => ({
    ...t,
    percentage: t.total === 0 ? 0 : Math.round((t.earned / t.total) * 100),
  }));

  const submittedAt = new Date().toISOString();
  const { data: attemptRow, error: insErr } = await db
    .from("test_attempts")
    .insert({
      student_id: studentId,
      test_id: testId,
      earned_marks: earned,
      total_marks: total,
      percentage,
      correct_count: correct,
      incorrect_count: incorrect,
      unanswered_count: unanswered,
      topic_breakdown: topics,
      submitted_at: submittedAt,
    })
    .select("id, submitted_at")
    .single();
  if (insErr) throw insErr;
  if (!attemptRow) throw new HttpError(500, "Could not save attempt.");

  const attemptId = String(attemptRow.id);
  if (items.length > 0) {
    await db.from("attempt_answers").insert(
      items.map((item) => ({
        attempt_id: attemptId,
        question_id: item.questionId,
        student_answer: item.given,
        is_correct: item.correct,
        earned_marks: item.earned,
      }))
    );
  }

  await db
    .from("test_progress")
    .delete()
    .eq("student_id", studentId)
    .eq("test_id", testId);

  return {
    id: attemptId,
    testId,
    answers,
    result: {
      earned,
      total,
      percentage,
      correct,
      incorrect,
      unanswered,
      items,
      topics,
    },
    submittedAt: String(attemptRow.submitted_at ?? submittedAt),
  };
}

// --- Auto-patched mock API exports ---
export const listMocks = listTests;

export const getMockById = getTestById;

export const submitMockAttempt = submitTestAttempt;

export async function getAttemptById(
  userIdOrAttemptId: string,
  attemptIdOrIsAdmin?: string | boolean,
  isAdmin: boolean = false
) {
  const supabase = getSupabaseAdmin();
  let attemptId: string;
  let userId: string | undefined;
  let admin = false;

  if (typeof attemptIdOrIsAdmin === "string") {
    userId = userIdOrAttemptId;
    attemptId = attemptIdOrIsAdmin;
    admin = Boolean(isAdmin);
  } else {
    attemptId = userIdOrAttemptId;
    admin = Boolean(attemptIdOrIsAdmin);
  }

  let query = supabase.from("test_attempts").select("*, test:tests(*)").eq("id", attemptId);
  if (!admin && userId) {
    query = query.eq("student_id", userId);
  }
  const { data, error } = await query.single();
  if (error || !data) throw new HttpError(404, "Attempt not found");
  return data;
}

export async function listAttempts(userId: string, testId?: string) {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("test_attempts")
    .select("id, test_id, earned_marks, total_marks, percentage, correct_count, incorrect_count, unanswered_count, topic_breakdown, submitted_at")
    .eq("student_id", userId)
    .order("submitted_at", { ascending: false });
  if (testId) query = query.eq("test_id", testId);
  const { data, error } = await query;
  if (error) throw new HttpError(500, error.message);
  return data ?? [];
}

export async function listSubjects() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("subjects").select("*").order("name", { ascending: true });
  if (error) throw new HttpError(500, error.message);
  return data ?? [];
}

export async function getTestProgress(userId: string, testId: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("test_progress")
    .select("answers, current_question_index, updated_at")
    .eq("student_id", userId)
    .eq("test_id", testId)
    .maybeSingle();
  return data ?? null;
}

export async function saveTestProgress(
  userId: string,
  testIdOrProgress: string | Record<string, any>,
  progressPayload?: any
) {
  const supabase = getSupabaseAdmin();
  const testId = typeof testIdOrProgress === "string"
    ? testIdOrProgress
    : String(testIdOrProgress?.testId ?? "");
  const progress = typeof testIdOrProgress === "string" ? progressPayload : testIdOrProgress;

  const { error } = await supabase.from("test_progress").upsert({
    student_id: userId,
    test_id: testId,
    answers: progress?.answers ?? {},
    current_question_index: progress?.currentQuestionIndex ?? progress?.current_question_index ?? progress?.index ?? 0,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new HttpError(500, error.message);
  return { success: true };
}

export async function clearTestProgress(userId: string, testId: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("test_progress")
    .delete()
    .eq("student_id", userId)
    .eq("test_id", testId);
  if (error) throw new HttpError(500, error.message);
  return { success: true };
}

export function validateSubmissionInput(input: any):
  | { ok: true; testId: string; answers: Record<string, string> }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid submission payload." };
  }
  const testId = typeof input.testId === "string" ? input.testId.trim() : "";
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(testId) && !testId.startsWith("sample-") && !testId.startsWith("test-")) {
    return { ok: false, error: "Valid testId is required." };
  }
  if (!input.answers || typeof input.answers !== "object" || Array.isArray(input.answers)) {
    return { ok: false, error: "Answers map is required." };
  }
  const answers: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.answers)) {
    if (typeof v === "string") answers[k] = v;
    else if (typeof v === "number" || typeof v === "boolean") answers[k] = String(v);
  }
  return { ok: true, testId, answers };
}

export type AnswerKeyRecord = {
  questionId: string;
  correctOptionIndex: number | null;
  keywords: string[];
  sampleAnswer: string | null;
  explanation: string | null;
};

export function scoreQuestionPure(
  q: Question,
  ans: AnswerKeyRecord | undefined,
  rawGiven: string | undefined
): QuestionResult {
  const options = q.options ?? [];
  const marks = q.marks ?? 1;
  const chapterId = q.chapterId;
  const chapterName = q.chapterName ?? sampleChapterName(chapterId);
  const answered = rawGiven !== undefined && String(rawGiven).trim() !== "";

  let correct = false;
  let expected = "";
  let given = "";

  if (q.type === "mcq") {
    const correctIdx = typeof ans?.correctOptionIndex === "number" ? ans.correctOptionIndex : (q.correctOptionIndex ?? -1);
    expected = options[correctIdx] ?? "";
    if (answered) {
      const asIdx = Number(rawGiven);
      if (!Number.isNaN(asIdx) && options[asIdx] !== undefined) {
        given = options[asIdx];
        correct = asIdx === correctIdx;
      } else {
        given = String(rawGiven).trim();
        correct = given === expected;
      }
    }
  } else {
    expected = ans?.sampleAnswer ?? q.sampleAnswer ?? "";
    const kw = ans?.keywords ?? q.keywords ?? [];
    if (answered) {
      given = String(rawGiven).trim();
      correct = matchesKeywords(given, kw);
    }
  }

  return {
    questionId: q.id,
    text: q.text,
    chapterId,
    chapterName,
    answered,
    correct,
    earned: correct ? marks : 0,
    marks,
    given,
    expected,
    explanation: ans?.explanation ?? q.explanation,
    simulated: q.type === "short-answer",
  };
}

export function scoreAttemptPure(
  questions: Question[],
  answerKeys: Map<string, AnswerKeyRecord>,
  answers: Record<string, string>,
  chapterNames?: Map<string, string>
): ScoreResult {
  const items: QuestionResult[] = questions.map((q) => {
    const item = scoreQuestionPure(q, answerKeys.get(q.id), answers[q.id]);
    if (chapterNames && q.chapterId && chapterNames.has(q.chapterId)) {
      item.chapterName = chapterNames.get(q.chapterId);
    }
    return item;
  });

  const earned = items.reduce((sum, i) => sum + i.earned, 0);
  const total = items.reduce((sum, i) => sum + i.marks, 0);
  const percentage = total === 0 ? 0 : Math.round((earned / total) * 100);
  const correct = items.filter((i) => i.correct).length;
  const incorrect = items.filter((i) => i.answered && !i.correct).length;
  const unanswered = items.filter((i) => !i.answered).length;

  const byChapter = new Map<string, TopicResult>();
  for (const item of items) {
    const chId = item.chapterId ?? "general";
    const row = byChapter.get(chId) ?? {
      chapterId: chId,
      name: item.chapterName ?? sampleChapterName(chId),
      earned: 0,
      total: 0,
      percentage: 0,
    };
    row.earned += item.earned;
    row.total += item.marks;
    byChapter.set(chId, row);
  }
  const topics = [...byChapter.values()].map((t) => ({
    ...t,
    percentage: t.total === 0 ? 0 : Math.round((t.earned / t.total) * 100),
  }));

  return {
    earned,
    total,
    percentage,
    correct,
    incorrect,
    unanswered,
    items,
    topics,
  };
}
