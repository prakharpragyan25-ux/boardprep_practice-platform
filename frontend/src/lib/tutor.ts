import { apiCall, getAccessToken, ApiError } from "./apiAuth";
import { getCached, invalidateClientCache, swrFetch } from "./clientCache";
import { answerFromSyllabus, parseCommand, starterQuestions } from "./syllabusMatcher";

/*
 * Ask AI. With a live Supabase session the question goes to /api/tutor (Gemini when a key is set on the server,
 * otherwise the syllabus matcher), the chat is saved in `public.tutor_messages`, and the API key never reaches
 * the browser. In demo mode or offline, askTutorLocal answers from the same syllabus matcher on this device.
 */
export type TutorReply = { text: string; matched: boolean; source?: "ai" | "syllabus" };
export type TutorHistoryMessage = { id: string; from: "me" | "tutor"; text: string; matched?: boolean };

/** Offline answer from the sample questions. Understands the `/steps` and `/explain` prefixes. */
export function askTutorLocal(question: string, classLevel: 10 | 12): TutorReply {
  const { command, question: q } = parseCommand(question);
  return { ...answerFromSyllabus(q, classLevel, command), source: "syllabus" };
}

export async function askTutor(question: string, classLevel: 10 | 12): Promise<TutorReply> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<TutorReply>("/api/tutor", token, { method: "POST", body: { question, classLevel } });
    if (res) {
      invalidateClientCache("tutor:history:");
      return res;
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }
  return askTutorLocal(question, classLevel);
}

/**
 * Saved chat for a signed-in student, with Stale-While-Revalidate caching so revisiting
 * `/student/ai-chat` within 2-3 minutes shows cached messages immediately and syncs in background.
 */
export async function loadTutorHistory(
  classLevel: 10 | 12,
  onUpdate?: (data: { messages: TutorHistoryMessage[]; starters: string[] }) => void
): Promise<{ messages: TutorHistoryMessage[]; starters: string[] } | null> {
  const token = await getAccessToken();
  if (!token) return null;
  const cacheKey = `tutor:history:${classLevel}`;
  try {
    return await swrFetch<{ messages: TutorHistoryMessage[]; starters: string[] } | null>(
      cacheKey,
      async () =>
        apiCall<{ messages: TutorHistoryMessage[]; starters: string[] }>(
          `/api/tutor?classLevel=${classLevel}`,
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

/** A few starter questions for the chat, taken from the sample bank for the chosen class. */
export { starterQuestions };
