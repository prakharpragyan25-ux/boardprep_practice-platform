import {
  backendSupabaseConfigured,
  getSupabaseAdmin,
  verifyStudentToken,
} from "../config/supabaseAdmin";

/*
 * Backend AI Tutor service (Pure Gemini API, no predefined sample answers).
 * Answers student doubts strictly from NCERT / CBSE Class 10 or Class 12 textbooks
 * according to the student's class level.
 * Keeps GEMINI_API_KEY strictly on the server, enforces rate limits, and logs history in public.tutor_messages.
 */



export type TutorReply = {
  text: string;
  matched: boolean;
  source: "ai";
};

export type TutorChatMessage = {
  id: string;
  from: "me" | "tutor";
  text: string;
  matched?: boolean;
  createdAt?: string;
};

const CLASS_10_TEXTBOOKS = [
  "NCERT Class 10 Mathematics (Real Numbers, Polynomials, Pair of Linear Equations in Two Variables, Quadratic Equations, Arithmetic Progressions, Triangles, Coordinate Geometry, Trigonometry, Circles, Areas Related to Circles, Surface Areas and Volumes, Statistics, Probability)",
  "NCERT Class 10 Science (Chemical Reactions and Equations, Acids Bases and Salts, Metals and Non-metals, Carbon and its Compounds, Life Processes, Control and Coordination, How do Organisms Reproduce, Heredity, Light Reflection and Refraction, The Human Eye and the Colourful World, Electricity, Magnetic Effects of Electric Current, Our Environment)",
  "NCERT Class 10 Social Science (India and the Contemporary World II History, Contemporary India II Geography, Democratic Politics II Civics, Understanding Economic Development Economics)",
  "NCERT Class 10 English (First Flight, Footprints Without Feet) and Hindi (Kshitij, Kritika)",
  "CBSE Class 10 Artificial Intelligence (Code 417)",
];

const CLASS_12_TEXTBOOKS = [
  "NCERT Class 12 Mathematics Part I & II (Relations and Functions, Inverse Trigonometric Functions, Matrices, Determinants, Continuity and Differentiability, Application of Derivatives, Integrals, Application of Integrals, Differential Equations, Vector Algebra, Three Dimensional Geometry, Linear Programming, Probability)",
  "NCERT Class 12 Physics Part I & II (Electric Charges and Fields, Electrostatic Potential and Capacitance, Current Electricity, Moving Charges and Magnetism, Magnetism and Matter, Electromagnetic Induction, Alternating Current, Electromagnetic Waves, Ray Optics and Optical Instruments, Wave Optics, Dual Nature of Radiation and Matter, Atoms, Nuclei, Semiconductor Electronics)",
  "NCERT Class 12 Chemistry Part I & II (Solutions, Electrochemistry, Chemical Kinetics, d- and f-Block Elements, Coordination Compounds, Haloalkanes and Haloarenes, Alcohols Phenols and Ethers, Aldehydes Ketones and Carboxylic Acids, Amines, Biomolecules)",
  "NCERT Class 12 Biology (Sexual Reproduction in Flowering Plants, Human Reproduction, Reproductive Health, Principles of Inheritance and Variation, Molecular Basis of Inheritance, Evolution, Human Health and Disease, Microbes in Human Welfare, Biotechnology Principles and Processes, Biotechnology and its Applications, Organisms and Populations, Ecosystem, Biodiversity and Conservation)",
  "NCERT Class 12 Computer Science (Python, Database Management, Computer Networks), English (Flamingo, Vistas), Economics, Accountancy, and Business Studies",
];

// Per-student in-memory rate limit window (15 requests per 10 minutes)
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
const rateLimitBuckets = new Map<string, number[]>();

export function checkRateLimit(
  studentKey: string,
  now = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const history = (rateLimitBuckets.get(studentKey) ?? []).filter(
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
  rateLimitBuckets.set(studentKey, history);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitsForTest() {
  rateLimitBuckets.clear();
}

export function parsePromptCommand(rawQuestion: string): {
  mode: "default" | "explain" | "steps";
  cleanedQuestion: string;
} {
  const trimmed = rawQuestion.trim();
  if (/^\/explain\b/i.test(trimmed)) {
    return {
      mode: "explain",
      cleanedQuestion: trimmed.replace(/^\/explain\b/i, "").trim() || trimmed,
    };
  }
  if (/^\/steps\b/i.test(trimmed)) {
    return {
      mode: "steps",
      cleanedQuestion: trimmed.replace(/^\/steps\b/i, "").trim() || trimmed,
    };
  }
  return { mode: "default", cleanedQuestion: trimmed };
}

export function buildSystemPrompt(
  classLevel: 10 | 12,
  mode: "default" | "explain" | "steps"
): string {
  const textbooks =
    classLevel === 12 ? CLASS_12_TEXTBOOKS : CLASS_10_TEXTBOOKS;

  const modeInstruction =
    mode === "steps"
      ? "Write the answer as numbered board-exam steps (Step 1, Step 2, Step 3...) showing formulas, substitutions, and the final result clearly."
      : mode === "explain"
      ? "Explain the concept in clear, plain sentences using an everyday example from the NCERT textbook so a Class " +
        classLevel +
        " student understands why it works."
      : "Give a clear, accurate, board-exam-ready explanation grounded in the Class " +
        classLevel +
        " NCERT textbook.";

  return [
    `You are the BoardPrep AI Tutor for CBSE Class ${classLevel} students in India.`,
    `You must answer doubts strictly using the official NCERT and CBSE Class ${classLevel} textbooks listed below:`,
    ...textbooks.map((t) => `- ${t}`),
    "",
    "Strict Rules:",
    `1. Tailor the depth, definitions, formulas, and terminology strictly to Class ${classLevel} NCERT textbooks (do not use college-level methods when a Class ${classLevel} student asks, and use full Class 12 derivations/calculus when a Class 12 student asks).`,
    "2. At the end of every syllabus answer, include a short line: 'Textbook Reference: NCERT Class " +
      classLevel +
      " <Subject>, Chapter: <Chapter Name>'.",
    "3. Never use em dashes in your reply. Use plain punctuation and clear sentences.",
    `4. If the student's question is completely unrelated to school academics or outside the CBSE Class ${classLevel} curriculum, start your reply with the exact token OUT_OF_SYLLABUS: followed by one polite sentence explaining that you only answer CBSE Class ${classLevel} textbook doubts.`,
    modeInstruction,
  ].join("\n");
}

async function callGeminiTextbookTutor(
  question: string,
  classLevel: 10 | 12
): Promise<TutorReply> {
  const geminiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.AI_API_KEY ||
    ""
  ).trim();

  if (!geminiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing in frontend/.env.local. Add GEMINI_API_KEY=your_key and restart the server."
    );
  }

  const { mode, cleanedQuestion } = parsePromptCommand(question);
  const systemPrompt = buildSystemPrompt(classLevel, mode);
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Student Class: Class ${classLevel}\nDoubt: ${cleanedQuestion}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 700,
        },
      }),
    }
  );

  if (!response.ok) {
    const errJson: any = await response.json().catch(() => ({}));
    const apiMessage =
      errJson?.error?.message || `Gemini API returned status ${response.status}`;
    throw new Error(`AI Tutor error: ${apiMessage}`);
  }

  const json: any = await response.json();
  const rawReply: string =
    json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";

  if (!rawReply) {
    throw new Error(
      "The AI tutor could not generate an answer for that question. Please rephrase your doubt and try again."
    );
  }

  const sanitized = rawReply.replace(/[\u2014\u2013]/g, "-");

  if (/^OUT_OF_SYLLABUS:/i.test(sanitized)) {
    const cleanOut = sanitized.replace(/^OUT_OF_SYLLABUS:\s*/i, "").trim();
    return {
      matched: false,
      source: "ai",
      text:
        cleanOut ||
        `That topic is outside the NCERT Class ${classLevel} textbooks.`,
    };
  }

  return {
    matched: true,
    source: "ai",
    text: sanitized,
  };
}

export class TutorService {
  /**
   * Answers a student's question live via Gemini using their Class 10 or Class 12 NCERT textbook curriculum,
   * enforces per-student rate limits, and saves the conversation in public.tutor_messages.
   */
  static async askQuestion(
    userJwtToken: string | null,
    question: string,
    requestedClassLevel?: 10 | 12
  ): Promise<TutorReply> {
    const cleanQuestion = (question ?? "").trim().slice(0, 600);
    if (!cleanQuestion) {
      throw new Error("Please enter a question.");
    }

    let studentId: string | null = null;
    let profileClassLevel: 10 | 12 | undefined = undefined;
    

    if (userJwtToken && backendSupabaseConfigured) {
      try {
        const verified = await verifyStudentToken(userJwtToken);
        studentId = verified.userId;
        profileClassLevel =
          verified.classLevel === 10 || verified.classLevel === 12
            ? verified.classLevel
            : undefined;
      } catch {
        studentId = null;
      }
    }

    // Prefer the class level explicitly sent from the UI class switcher, falling back to the student's profile class_level
    const effectiveClassLevel: 10 | 12 =
      requestedClassLevel === 12 || requestedClassLevel === 10
        ? requestedClassLevel
        : profileClassLevel ?? 10;

    const rateKey = studentId ?? "anon-student";
    const limit = checkRateLimit(rateKey);
    if (!limit.allowed) {
      throw new Error(
        `You have asked many questions in a short time. Please wait ${limit.retryAfterSeconds} seconds and try again.`
      );
    }

    const reply = await callGeminiTextbookTutor(
      cleanQuestion,
      effectiveClassLevel
    );

    if (studentId && backendSupabaseConfigured) {
      try {
        const admin = getSupabaseAdmin();
        await admin.from("tutor_messages").insert([
          {
            student_id: studentId,
            class_level: effectiveClassLevel,
            role: "student",
            text: cleanQuestion,
            matched: true,
          },
          {
            student_id: studentId,
            class_level: effectiveClassLevel,
            role: "tutor",
            text: reply.text,
            matched: reply.matched,
          },
        ]);
      } catch {
        /* non-blocking history insert */
      }
    }

    return reply;
  }

  /**
   * Loads the authenticated student's recent tutor chat history from public.tutor_messages.
   */
  static async getHistory(userJwtToken: string): Promise<TutorChatMessage[]> {
    const student = await verifyStudentToken(userJwtToken);
    const admin = getSupabaseAdmin();

    const { data, error } = await admin
      .from("tutor_messages")
      .select("id, role, text, matched, created_at")
      .eq("student_id", student.userId)
      .order("created_at", { ascending: true })
      .limit(60);

    if (error) {
      throw new Error(`Failed to load chat history: ${error.message}`);
    }

    return (data ?? []).map((row: any) => ({
      id: row.id,
      from: row.role === "student" ? "me" : "tutor",
      text: row.text,
      matched: row.matched ?? true,
      createdAt: row.created_at,
    }));
  }

  /**
   * Clears the authenticated student's tutor chat history in public.tutor_messages.
   */
  static async clearHistory(userJwtToken: string): Promise<void> {
    const student = await verifyStudentToken(userJwtToken);
    const admin = getSupabaseAdmin();

    const { error } = await admin
      .from("tutor_messages")
      .delete()
      .eq("student_id", student.userId);

    if (error) {
      throw new Error(`Failed to clear chat history: ${error.message}`);
    }
  }
}