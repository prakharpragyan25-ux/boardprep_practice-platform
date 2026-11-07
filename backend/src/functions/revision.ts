import { bearerToken } from "../config/supabaseAdmin";
import { asObject, fail, ok, toResponse, type BackendRequest, type BackendResponse } from "./http";
import { RevisionService } from "../services/revisionService";

/** POST /api/revision/view: generates a signed Supabase storage URL (or local fallback) for revision sheets. */
export async function handleRevisionView(req: BackendRequest): Promise<BackendResponse> {
  try {
    if (req.method !== "POST") return fail(405, "Method not allowed.");
    const token = bearerToken(req.headers["authorization"]);
    const body = asObject(req.body);

    const chapterSlug = typeof body.chapterSlug === "string" ? body.chapterSlug : "";
    const classLevel = typeof body.classLevel === "number" ? body.classLevel : Number(body.classLevel || 10);
    const subjectSlug = typeof body.subjectSlug === "string" ? body.subjectSlug : "";
    const pdfUrl = typeof body.pdfUrl === "string" ? body.pdfUrl : "";

    const result = await RevisionService.getSignedRevisionPdfUrl({
      chapterSlug,
      classLevel,
      subjectSlug,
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

    const chapterSlug = String(query.chapter || body.chapterSlug || "");
    const classLevel = Number(query.class || body.classLevel || 10);
    const subjectSlug = String(query.subject || body.subjectSlug || "");
    const pdfUrl = String(query.pdfUrl || body.pdfUrl || "");

    const result = await RevisionService.getSignedRevisionPdfUrl({
      chapterSlug,
      classLevel,
      subjectSlug,
      pdfUrl,
      userJwtToken: token ?? undefined,
    });

    return ok(result);
  } catch (err) {
    return toResponse(err);
  }
}
