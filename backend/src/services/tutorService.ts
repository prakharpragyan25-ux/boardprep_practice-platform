import { getSupabaseAdmin, HttpError } from "../config/supabaseAdmin";
import { answerFromSyllabus, findMatches, parseCommand, starterQuestions, type TutorCommand } from "./syllabusMatcher";

export const RATE_LIMIT_MAX = 15;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const QUESTION_MAX = 500;

export type TutorChatMessage = { id: string; from: "me" | "tutor"; text: string; matched?: boolean; createdAt: number };
export type TutorAnswer = { text: string; matched: boolean; source: "ai" | "syllabus" };

/**
 * Pure rate-limit check. `timestamps` are the times (ms) of the student's recent questions.
 * Returns how many seconds to wait, or 0 when another question is allowed.
 */
export function rateLimitWaitSeconds(timestamps: number[], now: number, max = RATE_LIMIT_MAX, windowMs = RATE_LIMIT_WINDOW_MS): number {
  const recent = timestamps.filter((t) => now - t < windowMs).sort((a, b) => a - b);
  if (recent.length < max) return 0;
  // the slot frees up when the oldest question that still counts leaves the window
  const blocking = recent[recent.length - max];
  return Math.max(1, Math.ceil((blocking + windowMs - now) / 1000));
}

export function validateQuestion(raw: { question?: unknown; classLevel?: unknown }): { ok: true; question: string; command: TutorCommand; classLevel: 10 | 12 } | { ok: false; error: string } {
  if (raw.classLevel !== 10 && raw.classLevel !== 12) return { ok: false, error: "Class must be 10 or 12." };
  if (typeof raw.question !== "string") return { ok: false, error: "Type a question." };
  const { command, question } = parseCommand(raw.question);
  if (question.length < 3) return { ok: false, error: "Type a question after the command." };
  if (question.length > QUESTION_MAX) return { ok: false, error: `Keep your question under ${QUESTION_MAX} characters.` };
  return { ok: true, question, command, classLevel: raw.classLevel };
}

export function parseClassLevel(raw: unknown): 10 | 12 {
  return Number(raw) === 12 ? 12 : 10;
}

export function starters(classLevel: 10 | 12) {
  return starterQuestions(classLevel);
}

async function recentQuestionTimes(studentId: string, now: number): Promise<number[]> {
  const since = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from("tutor_messages")
    .select("created_at")
    .eq("student_id", studentId)
    .eq("role", "student")
    .gte("created_at", since);
  if (error) throw error;
  return (data ?? []).map((r: { created_at: string }) => new Date(r.created_at).getTime());
}

export async function loadHistory(studentId: string, limit = 60): Promise<TutorChatMessage[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("tutor_messages")
    .select("id, role, text, matched, created_at")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? [])
    .reverse()
    .map((r: { id: string; role: "student" | "tutor"; text: string; matched: boolean; created_at: string }) => ({
      id: r.id,
      from: r.role === "student" ? ("me" as const) : ("tutor" as const),
      text: r.text,
      matched: r.role === "tutor" ? r.matched : undefined,
      createdAt: new Date(r.created_at).getTime(),
    }));
}

export async function clearHistory(studentId: string): Promise<void> {
  const { error } = await getSupabaseAdmin().from("tutor_messages").delete().eq("student_id", studentId);
  if (error) throw error;
}

const SYSTEM_PROMPT = `You are a friendly CBSE/board-exam tutor for school students.
Answer only questions that belong to the school syllabus for the student's class. If a question is outside it, or you are not sure, say so plainly and suggest asking a teacher. Never invent facts, formulas or numbers.
Keep answers short and clear, in simple words, suitable for a student in the given class.
If "Reference material" is given, rely on it first.`;

function commandHint(command: TutorCommand): string {
  if (command === "steps") return "Format the answer as numbered steps, written 'Step 1:', 'Step 2:' and so on, one per line.";
  if (command === "explain") return "Give a plain-language walkthrough, as if explaining to a friend, with a small example.";
  return "";
}

/** Calls Gemini. Returns null on any failure so the caller can fall back to the syllabus. */
export async function askGemini(question: string, classLevel: 10 | 12, command: TutorCommand): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const refs = findMatches(question, classLevel, 3)
    .map((m, i) => `${i + 1}. Q: ${m.entry.text}\n   A: ${m.entry.answer}`)
    .join("\n");
  const prompt = [`Class: ${classLevel}`, refs ? `Reference material:\n${refs}` : "", commandHint(command), `Student question: ${question}`].filter(Boolean).join("\n\n");
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 800 },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function answerQuestion(studentId: string, input: { question: string; classLevel: 10 | 12; command: TutorCommand }): Promise<TutorAnswer> {
  const now = Date.now();
  const wait = rateLimitWaitSeconds(await recentQuestionTimes(studentId, now), now);
  if (wait > 0) {
    throw new HttpError(429, `You have asked ${RATE_LIMIT_MAX} questions in 10 minutes. Try again in ${Math.ceil(wait / 60)} minute(s).`);
  }

  let answer: TutorAnswer;
  const aiText = await askGemini(input.question, input.classLevel, input.command);
  if (aiText) {
    answer = { text: aiText, matched: true, source: "ai" };
  } else {
    const local = answerFromSyllabus(input.question, input.classLevel, input.command);
    answer = { ...local, source: "syllabus" };
  }

  // Student message first so the pair sorts in order.
  const t0 = new Date(now).toISOString();
  const t1 = new Date(now + 1).toISOString();
  const raw = input.command ? `/${input.command} ${input.question}` : input.question;
  const { error } = await getSupabaseAdmin().from("tutor_messages").insert([
    { student_id: studentId, class_level: input.classLevel, role: "student", text: raw, matched: true, created_at: t0 },
    { student_id: studentId, class_level: input.classLevel, role: "tutor", text: answer.text, matched: answer.matched, created_at: t1 },
  ]);
  if (error) console.error("Could not save tutor messages", error);
  return answer;
}
