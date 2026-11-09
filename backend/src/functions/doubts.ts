import { HttpError } from "../config/supabaseAdmin";
import { answerDoubt, createDoubt, deleteDoubt, listDoubts, validateAnswer, validateDoubtInput } from "../services/doubtService";
import { asObject, authenticate, fail, ok, toResponse, type BackendRequest, type BackendResponse } from "./http";

/** /api/doubts. GET, POST and DELETE are for the signed-in student; PATCH is for admins/teachers. */
export async function handleDoubts(req: BackendRequest): Promise<BackendResponse> {
  try {
    const user = await authenticate(req);
    const body = asObject(req.body);

    switch (req.method) {
      case "GET":
        return ok({ doubts: await listDoubts(user.userId) });
      case "POST": {
        const parsed = validateDoubtInput(body);
        if (!parsed.ok) return fail(400, parsed.error);
        return ok({ doubts: await createDoubt(user.userId, parsed.value) }, 201);
      }
      case "DELETE":
        return ok({ doubts: await deleteDoubt(user.userId, body.id) });
      case "PATCH": {
        if (user.role !== "admin" && user.role !== "teacher") {
          throw new HttpError(403, "Only a teacher or admin can answer doubts.");
        }
        const answer = validateAnswer(body.answer);
        if (!answer.ok) return fail(400, answer.error);
        return ok({ doubt: await answerDoubt(user.userId, body.id, answer.value) });
      }
      default:
        return fail(405, "Method not allowed.");
    }
  } catch (err) {
    return toResponse(err);
  }
}
