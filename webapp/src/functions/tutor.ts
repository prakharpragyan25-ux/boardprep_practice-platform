import { backendSupabaseConfigured, bearerToken, verifyStudentToken } from "../config/supabaseAdmin";
import {
  answerQuestion,
  clearHistory,
  loadHistory,
  parseClassLevel,
  starters,
  validateQuestion,
  TutorService,
} from "../services/tutorService";
import {
  asObject,
  authenticate,
  fail,
  ok,
  toResponse,
  type BackendRequest,
  type BackendResponse,
} from "./http";

/**
 * /api/tutor.
 * GET returns chat history and starter questions.
 * POST asks the AI Tutor (Gemini API with fallback to syllabus matcher).
 * DELETE clears the session chat history.
 */
export async function handleTutor(req: BackendRequest): Promise<BackendResponse> {
  try {
    switch (req.method) {
      case "GET": {
        const classLevel = parseClassLevel(req.query?.classLevel);
        const token = bearerToken(req.headers["authorization"]);
        let messages: Awaited<ReturnType<typeof loadHistory>> = [];
        if (token) {
          try {
            const user = await verifyStudentToken(token);
            messages = await loadHistory(user.userId);
          } catch {
            messages = [];
          }
        }
        return ok({ messages, starters: starters(classLevel) });
      }

      case "POST": {
        // Signed-in users only in production. Offline/local demo mode keeps the
        // in-memory demo user so the app still works without Supabase configured.
        let userId: string;
        try {
          const user = await authenticate(req);
          userId = user.userId;
        } catch (err) {
          if (process.env.NODE_ENV === "production" && backendSupabaseConfigured) throw err;
          userId = "demo-user";
        }
        const parsed = validateQuestion(asObject(req.body));
        if (!parsed.ok) return fail(400, parsed.error);
        return ok(await answerQuestion(userId, parsed));
      }

      case "DELETE": {
        const user = await authenticate(req);
        await clearHistory(user.userId);
        return ok({ ok: true });
      }

      default:
        return fail(405, "Method not allowed.");
    }
  } catch (err) {
    return toResponse(err);
  }
}

/** Legacy / helper export for direct function calls */
export async function handleTutorRequest(
  method: string,
  authHeader: string | null,
  payload?: Record<string, any>
): Promise<{ status: number; body: any }> {
  const req: BackendRequest = {
    method,
    headers: { authorization: authHeader ?? undefined },
    body: payload,
  };
  const res = await handleTutor(req);
  return { status: res.status, body: res.body };
}
