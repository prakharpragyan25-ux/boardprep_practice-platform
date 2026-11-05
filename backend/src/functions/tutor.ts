import { bearerToken, verifyStudentToken } from "../config/supabaseAdmin";
import { answerQuestion, clearHistory, loadHistory, parseClassLevel, starters, validateQuestion } from "../services/tutorService";
import { asObject, authenticate, fail, ok, toResponse, type BackendRequest, type BackendResponse } from "./http";

/** /api/tutor. GET works signed out (starters only); POST and DELETE need a signed-in student. */
export async function handleTutor(req: BackendRequest): Promise<BackendResponse> {
  try {
    switch (req.method) {
      case "GET": {
        const classLevel = parseClassLevel(req.query?.classLevel);
        const token = bearerToken(req.headers["authorization"]);
        let messages: Awaited<ReturnType<typeof loadHistory>> = [];
        if (token) {
          const user = await verifyStudentToken(token);
          messages = await loadHistory(user.userId);
        }
        return ok({ messages, starters: starters(classLevel) });
      }
      case "POST": {
        const user = await authenticate(req);
        const parsed = validateQuestion(asObject(req.body));
        if (!parsed.ok) return fail(400, parsed.error);
        return ok(await answerQuestion(user.userId, parsed));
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
