import { getSupabaseAdmin, HttpError, bearerToken, verifyStudentToken } from "../config/supabaseAdmin";
import { ADMIN_KEY_USER, hasAdminSession } from "../config/adminKey";
import { validateAnswer, toDoubtRecord } from "../services/doubtService";
import { asObject, fail, ok, toResponse, type BackendRequest, type BackendResponse } from "./http";

/** Admin/teacher access: a valid admin-key session cookie, or a signed-in person whose profile role is admin or teacher. */
async function requireAdmin(req: BackendRequest): Promise<{ adminId: string | null }> {
  if (hasAdminSession(req.headers["cookie"])) return { adminId: null };
  const user = await verifyStudentToken(bearerToken(req.headers["authorization"]));
  if (user.role !== "admin" && user.role !== "teacher") throw new HttpError(403, "Admin access only.");
  return { adminId: user.userId };
}

const COLUMNS = "id, student_id, class_level, subject_id, text, status, answer, answered_by, created_at, answered_at";

/** /api/admin/doubts. GET lists every student's doubts, open ones first. PATCH writes an answer. */
export async function handleAdminDoubts(req: BackendRequest): Promise<BackendResponse> {
  try {
    const { adminId } = await requireAdmin(req);
    const db = getSupabaseAdmin();

    if (req.method === "GET") {
      const { data, error } = await db.from("doubts").select(COLUMNS).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      const rows = data ?? [];
      const ids = [...new Set(rows.map((r) => r.student_id as string))];
      const { data: people } = ids.length ? await db.from("profiles").select("id, full_name, email").in("id", ids) : { data: [] };
      const who = new Map((people ?? []).map((p) => [p.id as string, { name: p.full_name as string | null, email: p.email as string | null }]));
      const doubts = rows
        .map((r) => ({ ...toDoubtRecord(r as never), student: who.get(r.student_id as string) ?? { name: null, email: null } }))
        .sort((a, b) => Number(a.status === "answered") - Number(b.status === "answered") || b.createdAt - a.createdAt);
      return ok({ doubts });
    }

    if (req.method === "PATCH") {
      const body = asObject(req.body);
      const answer = validateAnswer(body.answer);
      if (!answer.ok) return fail(400, answer.error);
      if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) return fail(400, "Doubt id is not valid.");
      const { data, error } = await db
        .from("doubts")
        .update({ status: "answered", answer: answer.value, answered_by: adminId, answered_at: new Date().toISOString() })
        .eq("id", body.id)
        .select(COLUMNS)
        .maybeSingle();
      if (error) throw error;
      if (!data) return fail(404, "Doubt not found.");
      return ok({ doubt: toDoubtRecord(data as never) });
    }

    return fail(405, "Method not allowed.");
  } catch (err) {
    return toResponse(err);
  }
}

export { ADMIN_KEY_USER };
