import { hasAdminSession } from "../config/adminKey";
import {
  bearerToken,
  HttpError,
  supabaseIsConfigured,
  verifyStudentToken,
} from "../config/supabaseAdmin";
import { asObject, fail, ok, toResponse, type BackendRequest, type BackendResponse } from "./http";
import { RevisionService } from "../services/revisionService";

export async function requireTeacherOrAdminForRevision(req: BackendRequest): Promise<{ userId: string }> {
  if (hasAdminSession(req.headers["cookie"])) {
    return { userId: "admin-key" };
  }
  const token = bearerToken(req.headers["authorization"]);
  if (token && supabaseIsConfigured) {
    const user = await verifyStudentToken(token);
    if (user.role !== "teacher" && user.role !== "admin") {
      throw new HttpError(403, "Only teachers and admins can upload or manage revision sheets.");
    }
    return { userId: user.userId };
  }
  const devRole = req.headers["x-dev-role"];
  if (
    !supabaseIsConfigured ||
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_DEV_LOGIN === "1" ||
    devRole === "teacher" ||
    devRole === "admin"
  ) {
    return { userId: "local-teacher" };
  }
  throw new HttpError(401, "Sign in as a teacher or admin to upload revision sheets.");
}

/**
 * GET / POST / DELETE /api/revision
 * GET lists uploaded revision sheets.
 * POST uploads a new revision sheet PDF into Supabase Storage bucket REVISION_SHEETS.
 * DELETE removes a teacher-uploaded revision sheet.
 */
export async function handleRevisionSheets(req: BackendRequest): Promise<BackendResponse> {
  try {
    if (req.method === "GET") {
      const rawClass = req.query?.classLevel ? Number(req.query.classLevel) : undefined;
      const classLevel = rawClass === 10 || rawClass === 12 ? rawClass : undefined;
      const subjectId = req.query?.subjectId?.trim() || undefined;
      const subjectSlug = req.query?.subjectSlug?.trim() || undefined;
      const chapterSlug = req.query?.chapterSlug?.trim() || undefined;

      const sheets = await RevisionService.listRevisionSheets({
        classLevel,
        subjectId,
        subjectSlug,
        chapterSlug,
      });
      return ok({ sheets });
    }

    if (req.method === "POST") {
      const { userId } = await requireTeacherOrAdminForRevision(req);
      const body = asObject(req.body);
      const sheet = await RevisionService.uploadRevisionSheet({
        title: typeof body.title === "string" ? body.title : "",
        classLevel: Number(body.classLevel) === 12 ? 12 : 10,
        subjectId: typeof body.subjectId === "string" ? body.subjectId : "",
        subjectName: typeof body.subjectName === "string" ? body.subjectName : undefined,
        subjectSlug: typeof body.subjectSlug === "string" ? body.subjectSlug : undefined,
        chapterSlug: typeof body.chapterSlug === "string" ? body.chapterSlug : "",
        chapterName: typeof body.chapterName === "string" ? body.chapterName : undefined,
        fileName: typeof body.fileName === "string" ? body.fileName : undefined,
        fileBase64: typeof body.fileBase64 === "string" ? body.fileBase64 : undefined,
        storagePath: typeof body.storagePath === "string" ? body.storagePath : undefined,
        uploadedBy: userId,
      });
      return ok({ sheet }, 201);
    }

    if (req.method === "DELETE") {
      await requireTeacherOrAdminForRevision(req);
      const body = asObject(req.body);
      const id = String(req.query?.id || body.id || "").trim();
      if (!id) return fail(400, "Revision sheet ID is required.");
      await RevisionService.deleteRevisionSheet(id);
      return ok({ ok: true });
    }

    return fail(405, "Method not allowed.");
  } catch (err) {
    return toResponse(err);
  }
}

/** POST /api/revision/view: generates a signed Supabase storage URL (or local fallback) for revision sheets. */
export async function handleRevisionView(req: BackendRequest): Promise<BackendResponse> {
  try {
    if (req.method !== "POST") return fail(405, "Method not allowed.");
    const token = bearerToken(req.headers["authorization"]);
    const body = asObject(req.body);

    const id = typeof body.id === "string" ? body.id : "";
    const chapterSlug = typeof body.chapterSlug === "string" ? body.chapterSlug : "";
    const classLevel = typeof body.classLevel === "number" ? body.classLevel : Number(body.classLevel || 10);
    const subjectSlug = typeof body.subjectSlug === "string" ? body.subjectSlug : "";
    const storagePath = typeof body.storagePath === "string" ? body.storagePath : "";
    const pdfUrl = typeof body.pdfUrl === "string" ? body.pdfUrl : "";

    const result = await RevisionService.getSignedRevisionPdfUrl({
      id,
      chapterSlug,
      classLevel,
      subjectSlug,
      storagePath,
      pdfUrl,
      userJwtToken: token ?? undefined,
    });

    return ok(result);
  } catch (err) {
    return toResponse(err);
  }
}

/** GET /api/revision/pdf: redirects directly to the signed Supabase Storage URL or returns JSON. */
export async function handleRevisionPdf(req: BackendRequest): Promise<BackendResponse> {
  try {
    if (req.method !== "GET" && req.method !== "POST") return fail(405, "Method not allowed.");
    const token = bearerToken(req.headers["authorization"]);
    const query = req.query ?? {};
    const body = asObject(req.body);

    const id = String(query.id || body.id || "");
    const chapterSlug = String(query.chapter || body.chapterSlug || "");
    const classLevel = Number(query.class || body.classLevel || 10);
    const subjectSlug = String(query.subject || body.subjectSlug || "");
    const storagePath = String(query.path || body.storagePath || "");
    const pdfUrl = String(query.pdfUrl || body.pdfUrl || "");

    const result = await RevisionService.getSignedRevisionPdfUrl({
      id,
      chapterSlug,
      classLevel,
      subjectSlug,
      storagePath,
      pdfUrl,
      userJwtToken: token ?? undefined,
    });

    return ok(result);
  } catch (err) {
    return toResponse(err);
  }
}
