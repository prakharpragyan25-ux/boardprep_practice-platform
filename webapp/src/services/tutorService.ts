import { backendSupabaseConfigured, getSupabaseAdmin, HttpError } from "../config/supabaseAdmin";
import { serverCache } from "../lib/serverCache";
import {
  STUDENT_STUDY_ONLY_REPLY,
  answerAdminWebsiteHelp,
  answerBuiltInStudyQuestion,
  answerFromSyllabus,
  answerWebsiteHelp,
  adminStarterQuestions,
  findMatches,
  isClearlyOffTopicForStudent,
  isStudyRelatedQuestion,
  isWebsiteHelpQuestion,
  parseCommand,
  starterQuestions,
  teacherStarterQuestions,
  type TutorCommand,
  type TutorUserRole,
} from "./syllabusMatcher";

export const RATE_LIMIT_MAX = 15;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const QUESTION_MAX = 500;
const DB_RATE_SYNC_INTERVAL_MS = 30 * 1000;

export {
  STUDENT_STUDY_ONLY_REPLY,
  answerAdminWebsiteHelp,
  answerBuiltInStudyQuestion,
  answerWebsiteHelp,
  isClearlyOffTopicForStudent,
  isStudyRelatedQuestion,
  isWebsiteHelpQuestion,
  adminStarterQuestions,
  teacherStarterQuestions,
  type TutorUserRole,
};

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
  role?: unknown;
}):
  | {
      ok: true;
      question: string;
      command: TutorCommand;
      classLevel: 10 | 12;
      role?: TutorUserRole;
    }
  | { ok: false; error: string } {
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
  const role: TutorUserRole | undefined =
    raw.role === "admin"
      ? "admin"
      : raw.role === "teacher"
      ? "teacher"
      : raw.role === "student"
      ? "student"
      : undefined;

  return {
    ok: true,
    question,
    command,
    classLevel: raw.classLevel,
    ...(role ? { role } : {}),
  };
}

export function parseClassLevel(raw: unknown): 10 | 12 {
  return Number(raw) === 12 ? 12 : 10;
}

export function starters(classLevel: 10 | 12, role: TutorUserRole = "student") {
  if (role === "admin") {
    return adminStarterQuestions();
  }
  if (role === "teacher") {
    return teacherStarterQuestions();
  }
  return starterQuestions(classLevel);
}

export { starterQuestions };

// In-memory timestamps cache + periodic DB sync tracking
const inMemoryTimestamps = new Map<string, number[]>();
const lastDbSyncByStudent = new Map<string, number>();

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
  lastDbSyncByStudent.clear();
}

async function recentQuestionTimes(studentId: string, now: number): Promise<number[]> {
  const currentMem = (inMemoryTimestamps.get(studentId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  inMemoryTimestamps.set(studentId, currentMem);

  const lastSync = lastDbSyncByStudent.get(studentId) ?? 0;
  if (!backendSupabaseConfigured || (lastSync > 0 && now - lastSync < DB_RATE_SYNC_INTERVAL_MS)) {
    return currentMem;
  }

  try {
    lastDbSyncByStudent.set(studentId, now);
    const since = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString();
    const { data, error } = await getSupabaseAdmin()
      .from("tutor_messages")
      .select("created_at")
      .eq("student_id", studentId)
      .eq("role", "student")
      .gte("created_at", since);
    if (error || !data) return inMemoryTimestamps.get(studentId) ?? [];

    const dbTimes = data
      .map((r: { created_at: string }) => new Date(r.created_at).getTime())
      .filter((ts) => Number.isFinite(ts) && now - ts < RATE_LIMIT_WINDOW_MS);

    const latestMem = (inMemoryTimestamps.get(studentId) ?? []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS
    );
    const merged = Array.from(new Set([...dbTimes, ...latestMem])).sort((a, b) => a - b);
    inMemoryTimestamps.set(studentId, merged);
    return merged;
  } catch {
    return inMemoryTimestamps.get(studentId) ?? [];
  }
}

/**
 * Loads recent messages from public.tutor_messages for the authenticated user.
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
 * Clears the saved tutor messages for a user.
 */
export async function clearHistory(studentId: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("tutor_messages")
    .delete()
    .eq("student_id", studentId);
  if (error) throw error;
  inMemoryTimestamps.delete(studentId);
  lastDbSyncByStudent.delete(studentId);
  serverCache.invalidateByTags(`tutor:${studentId}`, "tutor-telemetry");
}

function buildStudentSystemPrompt(classLevel: 10 | 12): string {
  return [
    `You are the BoardPrep AI Tutor for CBSE Class ${classLevel} students in India.`,
    "Your ONLY role is to answer study-related and academic questions.",
    "",
    "Rules for Students:",
    `1. If the student asks anything related to studies, academics, school subjects (Mathematics, Science, Physics, Chemistry, Biology, Social Science, History, Geography, Civics/Political Science, Economics, English, Hindi, Sanskrit, Computer Science, Information Technology, Artificial Intelligence, Commerce, Olympiads, etc.), homework problems, formulas, derivations, definitions, exam preparation, or study strategies, answer clearly, accurately, and encouragingly for Class ${classLevel} (CBSE/NCERT level).`,
    "2. If the student includes '/steps', format the solution in clean numbered steps (Step 1, Step 2...) showing all formulas, substitutions, and calculations.",
    "3. If the student includes '/explain', provide an intuitive, easy-to-understand walkthrough with relatable real-world examples.",
    "4. Use clear markdown formatting (bolding, bullet points, numbered lists, math symbols) to make answers easy to read.",
    `5. STRICT OFF-TOPIC RULE: If the student asks about ANYTHING ELSE that is NOT related to studies or academics (such as video games, movies, sports scores, celebrity gossip, jokes, cooking, shopping, non-academic chit-chat, or teacher website tasks like uploading revision PDFs), DO NOT answer the question. Reply with ONLY this exact sentence:`,
    STUDENT_STUDY_ONLY_REPLY,
  ].join("\n");
}

function buildStaffSystemPrompt(
  classLevel: 10 | 12,
  role: "teacher" | "admin"
): string {
  const isAdmin = role === "admin";
  return [
    `You are the BoardPrep AI Assistant for ${isAdmin ? "Administrators" : "Teachers"} (currently viewing Class ${classLevel}).`,
    isAdmin
      ? "Like the teacher assistant, you can answer academic questions, lesson-planning questions, general questions, and help with teacher tools. You also provide guidance for the Admin Panel. Give guidance only; the user must perform actions in the app."
      : "Teachers have unrestricted access: you can answer ANY question they ask — including academic subject questions, question paper creation, lesson planning, general knowledge, everyday questions, AND help with using or navigating the BoardPrep website.",
    "",
    `BoardPrep Website Guide for ${isAdmin ? "Teachers and Administrators" : "Teachers"}:`,
    "- **Teacher Hub (`/teacher/dashboard` or `/teacher`):** Main teacher dashboard with classroom stats, class filter chips (All classes, Class 10-A, 10-B, 10-C, 12-A, 12-C), and 7 Classroom Tools.",
    "- **Where to Upload Revision Sheet PDFs & Videos (`/teacher/revision` or `/teacher/upload`):**",
    "  1. From the Teacher Hub, click **Upload Revision Sheets** (`/teacher/revision`) or open `/teacher/upload`.",
    "  2. Select **Class 10** or **Class 12** (assigned to all students of that class).",
    "  3. Choose the **Subject** and **Chapter**, and optionally type a **Revision Sheet Title**.",
    "  4. Under **Select Revision Sheet PDF**, pick a `.pdf` file and click **Upload Revision Sheet for Class 10/12** (stored in Supabase bucket `REVISION_SHEETS`).",
    "  5. View or delete uploaded sheets in the **Uploaded Revision Sheets** list below.",
    "- **Where to Upload & Publish Mock Tests (`/teacher/mock` or `/teacher/upload`):**",
    "  1. From the Teacher Hub, click **Upload Mock Tests** (`/teacher/mock`).",
    "  2. Choose **Class 10** or **Class 12**, select **Subject** and **Primary Chapter**, enter a **Mock Test Title**, and set **Time Allowed** (5 to 30 minutes).",
    "  3. Add **1 to 15 questions** — each can be **MCQ** (2-4 options, select the radio button for the correct answer) or **Subjective** (provide the Teacher's Reference Answer for proportional AI grading).",
    "  4. Click **Publish Mock Test**.",
    "- **Where to Schedule Question of the Day (`/teacher/qotd`):**",
    "  1. From the Teacher Hub, click **Question of the Day** (`/teacher/qotd`) and click **+ Schedule Question**.",
    "  2. Pick a **Subject** (or click **+ Add New Subject**), **Class Level** (10 or 12), **Scheduled Date** (Today, Tomorrow, +2 Days, +5 Days, or custom date), and choose **Subjective (AI Evaluated)** or **Multiple Choice (MCQ)**.",
    "- **Where to Post Announcements (`/teacher/announcements`):**",
    "  1. From the Teacher Hub, click **Announcements** (`/teacher/announcements`).",
    "  2. Enter the title and message, pick **Priority Level** (Normal, Urgent, Low), **Target Audience** (All Classes, Class 10, Class 12), optional **Expiration Date**, and optional **Pin to top of student dashboard**, then click **Publish Announcement**.",
    "- **Where to Answer or Discard Student Doubts (`/teacher/doubts`):**",
    "  1. From the Teacher Hub, click **Student Doubts** (`/teacher/doubts`).",
    "  2. Filter by **Pending**, **Resolved**, **Discarded**, or **All**. Click **Answer Doubt** to write a response and resolve it, or **Discard / Dismiss** to remove invalid/spam doubts.",
    "- **Where to View Class Reports (`/teacher/reports`):** Shows the **Who did what** participation/score table and **Chapters needing attention** (students scoring under 60%).",
    "- **Where to Request Books or PYQs from Admin (`/teacher/requests`):** Open **Content Requests** (`/teacher/requests`) to request a Digital book, PYQ paper, or Mock test from the admin.",
    "- **Switching Views:** Click **Switch to Student View** in the Teacher Dashboard banner or top bar to preview `/student/dashboard`, and **Teacher View** to return to `/teacher/dashboard`.",
    "",
    "Instructions:",
    `1. Answer any question from ${isAdmin ? "the administrator" : "the teacher"} warmly, directly, and thoroughly.`,
    "2. When asked about website features (e.g. where to upload revision PDFs), give clear step-by-step instructions and include markdown links like `[Upload Revision Sheets](/teacher/revision)`.",
    "3. If `/steps` is used, format the answer in numbered steps (Step 1, Step 2...). If `/explain` is used, give an intuitive walkthrough with examples.",
    ...(isAdmin
      ? [
          "",
          "Admin Panel Guide:",
          "- **Admin Dashboard (`/admin`):** Admin Control Center with quick links to the platform management areas.",
          "- **Users & Roles (`/admin/users`):** Manage user accounts and role assignments.",
          "- **Syllabus & Chapters (`/admin/curriculum`):** Manage curriculum subjects, chapters, and chapter keywords.",
          "- **Announcements (`/admin/announcements`):** Manage platform announcements.",
          "- **Storage & Content (`/admin/storage`):** Review and manage stored content and storage buckets.",
          "- **Doubts & AI Audit (`/admin/doubts`):** Review student doubts and AI activity.",
          "",
          "Admin permissions and limits:",
          "1. Explain only the capabilities exposed by the relevant Admin Panel page; never suggest bypassing sign-in, role checks, or app permissions.",
          "2. Do not claim to have changed accounts, roles, curriculum, announcements, or stored content. The assistant provides instructions; changes must be made through the app.",
          "3. Do not expose or request passwords, access keys, API keys, or other secrets. If an action is unavailable, direct the user to the app's normal access controls or administrator.",
        ]
      : []),
  ].join("\n");
}

function buildTeacherSystemPrompt(classLevel: 10 | 12): string {
  return buildStaffSystemPrompt(classLevel, "teacher");
}

function buildAdminSystemPrompt(classLevel: 10 | 12): string {
  return buildStaffSystemPrompt(classLevel, "admin");
}

export function buildTutorSystemPrompt(
  classLevel: 10 | 12,
  role: TutorUserRole = "student"
): string {
  if (role === "admin") return buildAdminSystemPrompt(classLevel);
  return role === "teacher"
    ? buildTeacherSystemPrompt(classLevel)
    : buildStudentSystemPrompt(classLevel);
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
  command: TutorCommand,
  role: TutorUserRole = "student"
): Promise<{ text: string; matched: boolean } | null> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || "").trim();
  if (!isValidGeminiKey(apiKey)) return null;

  const preferredModel = (
    process.env.GEMINI_MODEL ||
    process.env.PRIMARY_GEMINI_MODEL ||
    "gemini-3.5-flash-lite"
  ).trim();
  const modelsToTry = [preferredModel, ...CANDIDATE_MODELS].filter(
    (m, i, arr) => m && arr.indexOf(m) === i
  );

  const systemPrompt = buildTutorSystemPrompt(classLevel, role);
  const hint = commandHint(command);
  const promptParts = [
    role === "admin"
      ? `User Role: Administrator (Class ${classLevel} context)`
      : role === "teacher"
      ? `User Role: Teacher (Class ${classLevel} context)`
      : `Student Class Level: Class ${classLevel}`,
    hint ? `Instruction: ${hint}` : "",
    `Question: ${question}`,
  ]
    .filter(Boolean)
    .join("\n\n");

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

      // Normalize off-topic refusal for students
      if (
        role === "student" &&
        /only ask questions related to studies/i.test(sanitized)
      ) {
        return { text: STUDENT_STUDY_ONLY_REPLY, matched: true };
      }

      return { text: sanitized, matched: true };
    } catch (err: any) {
      console.warn(`Model ${model} fetch failed:`, err?.message);
    }
  }

  return null;
}

/**
 * Pure local/fallback answer resolver for a student, teacher, or admin question
 * (used when Gemini is not configured or unreachable, and in unit tests).
 */
export function resolveFallbackAnswer(input: {
  question: string;
  classLevel: 10 | 12;
  command: TutorCommand;
  role?: TutorUserRole;
}): TutorAnswer {
  const role: TutorUserRole =
    input.role === "admin" ? "admin" : input.role === "teacher" ? "teacher" : "student";

  if (role === "teacher" || role === "admin") {
    if (role === "admin") {
      const adminHelp = answerAdminWebsiteHelp(input.question);
      if (adminHelp) {
        return { text: adminHelp, matched: true, source: "syllabus" };
      }
    }
    const webHelp = answerWebsiteHelp(input.question);
    if (webHelp) {
      return { text: webHelp, matched: true, source: "syllabus" };
    }
    const local = answerFromSyllabus(input.question, input.classLevel, input.command);
    if (local.matched) {
      return { text: local.text, matched: true, source: "syllabus" };
    }
    const builtIn = answerBuiltInStudyQuestion(
      input.question,
      input.classLevel,
      input.command
    );
    if (builtIn) {
      return { text: builtIn.text, matched: true, source: "syllabus" };
    }
    return {
      text: [
        role === "admin"
          ? "I am your **BoardPrep Admin Assistant**! I can help with teacher tools, admin-panel navigation, and academic questions."
          : "I am your **BoardPrep Teacher Assistant**! Here is how I can help you right now:",
        ...(role === "admin"
          ? [
              "- **Admin Dashboard:** Open [Admin Control Center](/admin).",
              "- **Users & Roles:** Manage accounts and role assignments at [User & Role Manager](/admin/users).",
              "- **Curriculum:** Manage subjects and chapters at [Syllabus & Chapters Manager](/admin/curriculum).",
              "- **Announcements:** Manage notices at [Announcements Manager](/admin/announcements).",
              "- **Storage & Content:** Review stored content at [Storage & Content Audit Hub](/admin/storage).",
              "- **Doubts & AI Audit:** Review student doubts and AI activity at [Doubts & AI Audit](/admin/doubts).",
              "- **Permissions:** The assistant gives guidance only; changes must be made in the app, which enforces your account's permissions.",
            ]
          : []),
        "- **Upload Revision PDFs:** Go to [Upload Revision Sheets](/teacher/revision) (or [/teacher/upload](/teacher/upload)) to upload chapter PDFs to `REVISION_SHEETS`.",
        "- **Publish Mock Tests:** Go to [Upload Mock Tests](/teacher/mock) to create timed MCQ and AI-evaluated subjective papers.",
        "- **Question of the Day:** Go to [Question of the Day](/teacher/qotd) to schedule daily questions.",
        "- **Student Doubts & Announcements:** Manage doubts at [Student Doubts](/teacher/doubts) or post class notices at [Announcements](/teacher/announcements).",
        "- **Academic & General Questions:** Ask any Class 10/12 concept question (or connect `GEMINI_API_KEY` on the server for open-ended AI generation).",
      ].join("\n"),
      matched: true,
      source: "syllabus",
    };
  }

  // Student role: only study-related questions are allowed
  if (isClearlyOffTopicForStudent(input.question)) {
    return { text: STUDENT_STUDY_ONLY_REPLY, matched: true, source: "syllabus" };
  }

  const local = answerFromSyllabus(input.question, input.classLevel, input.command);
  if (local.matched) {
    return { text: local.text, matched: true, source: "syllabus" };
  }

  const builtIn = answerBuiltInStudyQuestion(
    input.question,
    input.classLevel,
    input.command
  );
  if (builtIn) {
    return { text: builtIn.text, matched: true, source: "syllabus" };
  }

  return { text: STUDENT_STUDY_ONLY_REPLY, matched: true, source: "syllabus" };
}

/**
 * Handles answering a question: rate limits atomically, enforces role rules, calls Gemini, and persists to tutor_messages.
 */
export async function answerQuestion(
  studentId: string,
  input: {
    question: string;
    classLevel: 10 | 12;
    command: TutorCommand;
    role?: TutorUserRole;
  }
): Promise<TutorAnswer> {
  const role: TutorUserRole =
    input.role === "admin" ? "admin" : input.role === "teacher" ? "teacher" : "student";
  const now = Date.now();

  // Synchronously check in-memory timestamps and reserve this slot before awaiting DB or Gemini
  // so concurrent requests from the same user cannot bypass the 15-queries-per-10-minutes limit.
  const preExisting = (inMemoryTimestamps.get(studentId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  const preWait = rateLimitWaitSeconds(preExisting, now);
  if (preWait > 0) {
    throw new HttpError(
      429,
      `You have asked ${RATE_LIMIT_MAX} questions recently. Please wait ${Math.ceil(
        preWait / 60
      )} minute(s).`
    );
  }
  inMemoryTimestamps.set(studentId, [...preExisting, now]);

  const syncedTimestamps = await recentQuestionTimes(studentId, now);
  const idx = syncedTimestamps.lastIndexOf(now);
  const priorTimestamps =
    idx !== -1
      ? [...syncedTimestamps.slice(0, idx), ...syncedTimestamps.slice(idx + 1)]
      : syncedTimestamps;
  const wait = rateLimitWaitSeconds(priorTimestamps, now);

  if (wait > 0) {
    // Roll back the reserved timestamp if DB sync revealed the user is rate-limited
    inMemoryTimestamps.set(studentId, priorTimestamps);
    throw new HttpError(
      429,
      `You have asked ${RATE_LIMIT_MAX} questions recently. Please wait ${Math.ceil(
        wait / 60
      )} minute(s).`
    );
  }

  let answer: TutorAnswer;

  // For students, immediately reject clearly non-study or website-admin questions
  if (role === "student" && isClearlyOffTopicForStudent(input.question)) {
    answer = {
      text: STUDENT_STUDY_ONLY_REPLY,
      matched: true,
      source: "syllabus",
    };
  } else {
    const aiResult = await askGemini(
      input.question,
      input.classLevel,
      input.command,
      role
    );

    if (aiResult) {
      answer = { text: aiResult.text, matched: aiResult.matched, source: "ai" };
    } else {
      answer = resolveFallbackAnswer({ ...input, role });
    }
  }

  // Persist to public.tutor_messages
  if (backendSupabaseConfigured) {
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
  }

  return answer;
}

export class TutorService {
  static async askQuestion(
    studentIdOrToken: string | null,
    question: string,
    classLevel: 10 | 12 = 10,
    role: TutorUserRole = "student"
  ): Promise<TutorReply> {
    const { command, question: q } = parseCommand(question);
    return answerQuestion(studentIdOrToken || "anon-student", {
      question: q,
      classLevel,
      command,
      role,
    });
  }

  static async getHistory(studentId: string): Promise<TutorChatMessage[]> {
    return loadHistory(studentId);
  }

  static async clearHistory(studentId: string): Promise<void> {
    return clearHistory(studentId);
  }
}
