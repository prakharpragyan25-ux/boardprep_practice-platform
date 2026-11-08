import { getSupabaseAdmin, HttpError, bearerToken, verifyStudentToken } from "../config/supabaseAdmin";
import { ADMIN_KEY_USER, hasAdminSession } from "../config/adminKey";
import { validateAnswer, toDoubtRecord, listAllDoubts, answerDoubt, discardDoubt } from "../services/doubtService";
import { asObject, fail, ok, toResponse, type BackendRequest, type BackendResponse } from "./http";

/** Admin/teacher access: a valid admin-key cookie, dev shortcut login, or signed-in user with role admin/teacher. */
async function requireTeacherOrAdmin(req: BackendRequest): Promise<{ adminId: string | null }> {
  if (hasAdminSession(req.headers["cookie"])) return { adminId: null };
  const token = bearerToken(req.headers["authorization"]);
  if (
    (token === "dev-admin" || token === "admin") &&
    (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_LOGIN === "1")
  ) {
    return { adminId: null };
  }
  const user = await verifyStudentToken(token);
  if (user.role !== "admin" && user.role !== "teacher") {
    throw new HttpError(403, "Teacher or admin access only.");
  }
  return { adminId: user.userId };
}

/** /api/admin/doubts.
 * GET lists doubts (supports ?active=true / ?status=open to return active doubts only).
 * PATCH writes an answer or discards an invalid doubt.
 * DELETE discards/deletes a doubt.
 */
export async function handleAdminDoubts(req: BackendRequest): Promise<BackendResponse> {
  try {
    const { adminId } = await requireTeacherOrAdmin(req);

    if (req.method === "GET") {
      const activeOnly = req.query?.active === "true" || req.query?.status === "open" || req.query?.status === "pending";
      const classLevel = req.query?.classLevel ? Number(req.query.classLevel) : undefined;
      const doubts = await listAllDoubts({ activeOnly, classLevel });
      return ok({ doubts });
    }

    if (req.method === "PATCH") {
      const body = asObject(req.body);
      const id = body.id;
      if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
        return fail(400, "Doubt id is not valid.");
      }

      // Handle discard action via PATCH
      if (body.action === "discard" || body.status === "discarded") {
        await discardDoubt(id);
        return ok({ ok: true, id, status: "discarded" });
      }

      // Handle answer submission
      const answer = validateAnswer(body.answer);
      if (!answer.ok) return fail(400, answer.error);

      const status = body.status === "closed" ? "closed" : body.status === "answered" ? "answered" : "resolved";
      const doubt = await answerDoubt(adminId, id, answer.value, status);
      return ok({ doubt });
    }

    if (req.method === "DELETE") {
      const body = asObject(req.body);
      const id = typeof body.id === "string" ? body.id : req.query?.id;
      if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
        return fail(400, "Doubt id is not valid.");
      }
      await discardDoubt(id);
      return ok({ ok: true, id, status: "discarded" });
    }

    return fail(405, "Method not allowed.");
  } catch (err) {
    return toResponse(err);
  }
}

export { ADMIN_KEY_USER };
