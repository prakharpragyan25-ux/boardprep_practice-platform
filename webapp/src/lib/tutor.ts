import { apiCall, getAccessToken, ApiError } from "./apiAuth";
import { getSession } from "./auth";
import { getCached, invalidateClientCache, swrFetch } from "./clientCache";
import {
  STUDENT_STUDY_ONLY_REPLY,
  adminStarterQuestions,
  answerAdminWebsiteHelp,
  answerBuiltInStudyQuestion,
  answerFromSyllabus,
  answerWebsiteHelp,
  isClearlyOffTopicForStudent,
  parseCommand,
  starterQuestions,
  teacherStarterQuestions,
  type TutorUserRole,
} from "./syllabusMatcher";

/*
 * Ask AI. With a live Supabase session the question goes to /api/tutor (Gemini when a key is set on the server,
 * otherwise the syllabus/website matcher), the chat is saved in `public.tutor_messages`, and the API key never reaches
 * the browser. In demo mode or offline, askTutorLocal answers from the local matcher on this device.
 */
export type TutorReply = { text: string; matched: boolean; source?: "ai" | "syllabus" };
export type TutorHistoryMessage = { id: string; from: "me" | "tutor"; text: string; matched?: boolean };

export {
  STUDENT_STUDY_ONLY_REPLY,
  adminStarterQuestions,
  starterQuestions,
  teacherStarterQuestions,
  type TutorUserRole,
};

/** Determines the assistant role from the signed-in user and current view. */
export function detectClientTutorRole(explicitRole?: TutorUserRole): TutorUserRole {
  if (explicitRole) return explicitRole;
  const session = getSession();
  if (!session) return "student";
  if (session.role === "teacher") return "teacher";
  if (session.role === "admin" || session.admin) {
    if (typeof window === "undefined") return "admin";
    if (window.location.pathname.startsWith("/student")) return "student";
    if (window.location.pathname.startsWith("/admin")) return "admin";
    return "teacher";
  }
  return "student";
}

/**
 * Offline answer from the sample questions and website guide.
 * Enforces study-only restriction for students, while allowing staff to ask anything including website help.
 */
export function askTutorLocal(
  question: string,
  classLevel: 10 | 12,
  role?: TutorUserRole
): TutorReply {
  const effectiveRole = detectClientTutorRole(role);
  const { command, question: q } = parseCommand(question);

  if (effectiveRole === "admin") {
    const adminHelp = answerAdminWebsiteHelp(q);
    if (adminHelp) {
      return { text: adminHelp, matched: true, source: "syllabus" };
    }
  }

  if (effectiveRole === "teacher" || effectiveRole === "admin") {
    const webHelp = answerWebsiteHelp(q);
    if (webHelp) {
      return { text: webHelp, matched: true, source: "syllabus" };
    }
    const local = answerFromSyllabus(q, classLevel, command);
    if (local.matched) {
      return { ...local, source: "syllabus" };
    }
    const builtIn = answerBuiltInStudyQuestion(q, classLevel, command);
    if (builtIn) {
      return { ...builtIn, source: "syllabus" };
    }
    return {
      matched: true,
      source: "syllabus",
      text: [
        effectiveRole === "admin"
          ? "I am your **BoardPrep Admin Assistant**! I can help with teacher tools, admin-panel navigation, and academic questions."
          : "I am your **BoardPrep Teacher Assistant**! Here is how I can help you right now:",
        ...(effectiveRole === "admin"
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
    };
  }

  // Student role: only study-related questions are allowed
  if (isClearlyOffTopicForStudent(q)) {
    return { text: STUDENT_STUDY_ONLY_REPLY, matched: true, source: "syllabus" };
  }

  const local = answerFromSyllabus(q, classLevel, command);
  if (local.matched) {
    return { ...local, source: "syllabus" };
  }

  const builtIn = answerBuiltInStudyQuestion(q, classLevel, command);
  if (builtIn) {
    return { ...builtIn, source: "syllabus" };
  }

  return { text: STUDENT_STUDY_ONLY_REPLY, matched: true, source: "syllabus" };
}

export async function askTutor(
  question: string,
  classLevel: 10 | 12,
  role?: TutorUserRole
): Promise<TutorReply> {
  const effectiveRole = detectClientTutorRole(role);
  const token = await getAccessToken();
  try {
    const res = await apiCall<TutorReply>("/api/tutor", token, {
      method: "POST",
      body: { question, classLevel, role: effectiveRole },
    });
    if (res) {
      invalidateClientCache("tutor:history:");
      return res;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }
  return askTutorLocal(question, classLevel, effectiveRole);
}

/**
 * Saved chat for a signed-in user, with Stale-While-Revalidate caching so revisiting
 * `/student/ai-chat` or `/teacher/ai-chat` within 2-3 minutes shows cached messages immediately and syncs in background.
 */
export async function loadTutorHistory(
  classLevel: 10 | 12,
  onUpdate?: (data: { messages: TutorHistoryMessage[]; starters: string[] }) => void,
  role?: TutorUserRole
): Promise<{ messages: TutorHistoryMessage[]; starters: string[] } | null> {
  const effectiveRole = detectClientTutorRole(role);
  const token = await getAccessToken();
  if (!token) return null;
  const cacheKey = `tutor:history:${effectiveRole}:${classLevel}`;
  try {
    return await swrFetch<{ messages: TutorHistoryMessage[]; starters: string[] } | null>(
      cacheKey,
      async () =>
        apiCall<{ messages: TutorHistoryMessage[]; starters: string[] }>(
          `/api/tutor?classLevel=${classLevel}&role=${effectiveRole}`,
          token,
          { forceNetwork: true }
        ),
      {
        ttlMs: 180 * 1000,
        staleTtlMs: 30 * 60 * 1000,
        onUpdate: onUpdate
          ? (fresh) => {
              if (fresh) onUpdate(fresh);
            }
          : undefined,
      }
    );
  } catch {
    return getCached<{ messages: TutorHistoryMessage[]; starters: string[] }>(cacheKey);
  }
}

export async function clearTutorHistory(): Promise<void> {
  const token = await getAccessToken();
  invalidateClientCache("tutor:history:");
  if (token) await apiCall("/api/tutor", token, { method: "DELETE" });
}
