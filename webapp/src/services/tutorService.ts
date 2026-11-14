import { getSupabaseAdmin, HttpError } from "../config/supabaseAdmin";
import { serverCache } from "../lib/serverCache";
import {
  answerFromSyllabus,
  findMatches,
  parseCommand,
  starterQuestions,
  type TutorCommand,
} from "./syllabusMatcher";

export const RATE_LIMIT_MAX = 15;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const QUESTION_MAX = 500;

export type TutorChatMessage = {
  id: string;
  from: "me" | "tutor";
  text: string;
  matched?: boolean;
  createdAt: number;
};

export type TutorAnswer = {
  text: string;
  matched: boolean;
  source: "ai" | "syllabus";
};

export type TutorReply = TutorAnswer;

const isValidGeminiKey = (k: string) => k.length >= 20 && !/^gemini-/i.test(k);

/**
 * Pure rate-limit check. `timestamps` are the times (ms) of the student's recent questions.
 * Returns how many seconds to wait, or 0 when another question is allowed.
 */
export function rateLimitWaitSeconds(
  timestamps: number[],
  now: number,
  max = RATE_LIMIT_MAX,
  windowMs = RATE_LIMIT_WINDOW_MS
): number {
  const recent = timestamps.filter((t) => now - t < windowMs).sort((a, b) => a - b);
  if (recent.length < max) return 0;
  const blocking = recent[recent.length - max];
  return Math.max(1, Math.ceil((blocking + windowMs - now) / 1000));
}

export function validateQuestion(raw: {
  question?: unknown;
  classLevel?: unknown;
}): { ok: true; question: string; command: TutorCommand; classLevel: 10 | 12 } | { ok: false; error: string } {
  if (raw.classLevel !== 10 && raw.classLevel !== 12) {
    return { ok: false, error: "Class must be 10 or 12." };
  }
  if (typeof raw.question !== "string" || !raw.question.trim()) {
    return { ok: false, error: "Type a question." };
  }
  const { command, question } = parseCommand(raw.question);
  if (command && question.length < 1) {
    return { ok: false, error: "Type a question after the command." };
  }
  if (question.length < 1) {
    return { ok: false, error: "Type a question." };
  }
  if (question.length > QUESTION_MAX) {
    return { ok: false, error: `Keep your question under ${QUESTION_MAX} characters.` };
  }
  return { ok: true, question, command, classLevel: raw.classLevel };
}

export function parseClassLevel(raw: unknown): 10 | 12 {
  return Number(raw) === 12 ? 12 : 10;
}

export function starters(classLevel: 10 | 12) {
  return starterQuestions(classLevel);
}

export { starterQuestions };

// In-memory timestamps cache as fallback
const inMemoryTimestamps = new Map<string, number[]>();

export function checkRateLimit(
  studentKey: string,
  now = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const history = (inMemoryTimestamps.get(studentKey) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (history.length >= RATE_LIMIT_MAX) {
    const oldest = history[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }
  history.push(now);
  inMemoryTimestamps.set(studentKey, history);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitsForTest() {
  inMemoryTimestamps.clear();
}

async function recentQuestionTimes(studentId: string, now: number): Promise<number[]> {
  // Check in-memory timestamps first before querying database
  const cached = inMemoryTimestamps.get(studentId);
  if (cached && cached.length > 0) {
    return cached.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  }
  try {
    const since = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString();
    const { data, error } = await getSupabaseAdmin()
      .from("tutor_messages")
      .select("created_at")
      .eq("student_id", studentId)
      .eq("role", "student")
      .gte("created_at", since);
    if (error || !data) return inMemoryTimestamps.get(studentId) ?? [];
    const times = data.map((r: { created_at: string }) => new Date(r.created_at).getTime());
    inMemoryTimestamps.set(studentId, times);
    return times;
  } catch {
    return inMemoryTimestamps.get(studentId) ?? [];
  }
}

/**
 * Loads recent messages from public.tutor_messages for the authenticated student.
 * Cached on the server (3 min fresh + 5 min SWR) and invalidated when new messages are sent or cleared.
 */
export async function loadHistory(studentId: string, limit = 60): Promise<TutorChatMessage[]> {
  return serverCache.getOrFetch<TutorChatMessage[]>(
    `tutor:history:${studentId}:${limit}`,
    async () => {
      try {
        const { data, error } = await getSupabaseAdmin()
          .from("tutor_messages")
          .select("id, role, text, matched, created_at")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false })
          .limit(limit);

        if (error) {
          console.warn("Could not load tutor history from Supabase:", error.message);
          return [];
        }

        return (data ?? [])
          .reverse()
          .map((r: { id: string; role: string; text: string; matched: boolean; created_at: string }) => ({
            id: r.id,
            from: r.role === "student" ? ("me" as const) : ("tutor" as const),
            text: r.text,
            matched: r.role === "tutor" ? r.matched : undefined,
            createdAt: new Date(r.created_at).getTime(),
          }));
      } catch (err: any) {
        console.warn("loadHistory caught error:", err?.message);
        return [];
      }
    },
    {
      ttlMs: 3 * 60 * 1000,
      staleWhileRevalidateMs: 5 * 60 * 1000,
      tags: ["tutor", `tutor:${studentId}`],
    }
  );
}

/**
 * Clears the saved tutor messages for a student.
 */
export async function clearHistory(studentId: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("tutor_messages")
    .delete()
    .eq("student_id", studentId);
  if (error) throw error;
  inMemoryTimestamps.delete(studentId);
  serverCache.invalidateByTags(`tutor:${studentId}`, "tutor-telemetry");
}

function buildTutorSystemPrompt(classLevel: 10 | 12): string {
  return [
    `You are a knowledgeable, friendly, and helpful AI Tutor for CBSE Class ${classLevel} students in India.`,
    `You answer students' academic doubts, homework questions, concepts, and general questions clearly and encouragingly.`,
    "",
    "Instructions:",
    `1. Tailor the depth, terminology, and difficulty appropriately for Class ${classLevel} students (CBSE/NCERT level).`,
    "2. If the student includes '/steps', format the solution in clean, numbered steps (Step 1, Step 2...) showing all formulas, substitutions, and calculation steps.",
    "3. If the student includes '/explain', provide an intuitive, easy-to-understand walkthrough with relatable real-world examples.",
    "4. For general or conversational questions (like 'hello', 'who are you', 'how to study effectively'), respond warmly, politely, and helpfully.",
    "5. Use clear markdown formatting (bolding, bullet points, numbered lists, math symbols) to make answers easy to read.",
    "6. Do not refuse to answer academic questions.",
  ].join("\n");
}

function commandHint(command: TutorCommand): string {
  if (command === "steps") return "Format the solution as numbered steps (Step 1, Step 2...).";
  if (command === "explain") return "Provide a plain-language concept explanation with an everyday example.";
  return "";
}

// Candidates in order of speed and current API availability
const CANDIDATE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
  "gemini-flash-latest",
];

/**
 * Direct call to Google Gemini API with automatic candidate failover.
 */
export async function askGemini(
  question: string,
  classLevel: 10 | 12,
  command: TutorCommand
): Promise<{ text: string; matched: boolean } | null> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || "").trim();
  if (!isValidGeminiKey(apiKey)) return null;

  const preferredModel = (process.env.GEMINI_MODEL || process.env.PRIMARY_GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const modelsToTry = [
    preferredModel,
    ...CANDIDATE_MODELS,
  ].filter((m, i, arr) => m && arr.indexOf(m) === i);

  const systemPrompt = buildTutorSystemPrompt(classLevel);
  const hint = commandHint(command);
  const promptParts = [
    `Student Class Level: Class ${classLevel}`,
    hint ? `Instruction: ${hint}` : "",
    `Question: ${question}`,
  ].filter(Boolean).join("\n\n");

  for (const model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: promptParts }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 1000,
          },
        }),
        signal: AbortSignal.timeout(12_000),
      });

      if (!res.ok) {
        console.warn(`Gemini model ${model} returned status ${res.status}`);
        continue;
      }

      const data: any = await res.json();
      const rawText: string =
        data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

      if (!rawText) continue;

      const sanitized = rawText.replace(/[\u2014\u2013]/g, "-");
      return { text: sanitized, matched: true };
    } catch (err: any) {
      console.warn(`Model ${model} fetch failed:`, err?.message);
    }
  }

  return null;
}

/**
 * Handles answering a question: rate limits, calls Gemini, and persists to tutor_messages.
 */
export async function answerQuestion(
  studentId: string,
  input: { question: string; classLevel: 10 | 12; command: TutorCommand }
): Promise<TutorAnswer> {
  const now = Date.now();
  const timestamps = await recentQuestionTimes(studentId, now);
  const wait = rateLimitWaitSeconds(timestamps, now);

  if (wait > 0) {
    throw new HttpError(
      429,
      `You have asked ${RATE_LIMIT_MAX} questions recently. Please wait ${Math.ceil(
        wait / 60
      )} minute(s).`
    );
  }

  // Update in-memory rate limits
  const currentHistory = inMemoryTimestamps.get(studentId) ?? [];
  currentHistory.push(now);
  inMemoryTimestamps.set(studentId, currentHistory);

  let answer: TutorAnswer;
  const aiResult = await askGemini(input.question, input.classLevel, input.command);

  if (aiResult) {
    answer = { text: aiResult.text, matched: true, source: "ai" };
  } else {
    const local = answerFromSyllabus(input.question, input.classLevel, input.command);
    // If local matcher also didn't match, give a friendly default answer instead of a hard refusal
    if (!local.matched && input.question.trim().length > 0) {
      answer = {
        text: `I'm here to help with your Class ${input.classLevel} studies! Could you rephrase or give a bit more detail about what you'd like to learn? (You can also type /steps to see a problem solved step-by-step or /explain for concept explanations).`,
        matched: true,
        source: "syllabus",
      };
    } else {
      answer = { text: local.text, matched: local.matched, source: "syllabus" };
    }
  }

  // Persist to public.tutor_messages
  try {
    const t0 = new Date(now).toISOString();
    const t1 = new Date(now + 1).toISOString();
    const rawText = input.command ? `/${input.command} ${input.question}` : input.question;

    await getSupabaseAdmin().from("tutor_messages").insert([
      {
        student_id: studentId,
        class_level: input.classLevel,
        role: "student",
        text: rawText,
        matched: true,
        created_at: t0,
      },
      {
        student_id: studentId,
        class_level: input.classLevel,
        role: "tutor",
        text: answer.text,
        matched: answer.matched,
        created_at: t1,
      },
    ]);
    serverCache.invalidateByTags(`tutor:${studentId}`, "tutor-telemetry");
  } catch (dbErr: any) {
    console.warn("Could not persist tutor messages to Supabase:", dbErr?.message);
  }

  return answer;
}

export class TutorService {
  static async askQuestion(
    studentIdOrToken: string | null,
    question: string,
    classLevel: 10 | 12 = 10
  ): Promise<TutorReply> {
    const { command, question: q } = parseCommand(question);
    return answerQuestion(studentIdOrToken || "anon-student", {
      question: q,
      classLevel,
      command,
    });
  }

  static async getHistory(studentId: string): Promise<TutorChatMessage[]> {
    return loadHistory(studentId);
  }

  static async clearHistory(studentId: string): Promise<void> {
    return clearHistory(studentId);
  }
}
