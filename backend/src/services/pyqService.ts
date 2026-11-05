import { getSupabaseAdmin, HttpError } from "../config/supabaseAdmin";

export class PyqService {
  /**
   * Generates a temporary signed URL for a student after verifying their session token.
   */
  static async getSignedPaperUrl(userJwtToken: string, paperId: string) {
    const sb = getSupabaseAdmin();

    // 1. Verify student session
    const {
      data: { user },
      error: authErr,
    } = await sb.auth.getUser(userJwtToken);
    if (authErr || !user) throw new HttpError(401, "Unauthorized: Invalid student session");

    // 2. Fetch storage path
    const { data: paper, error: dbErr } = await sb.from("papers").select("title, storage_path").eq("id", paperId).single();
    if (dbErr || !paper) throw new HttpError(404, "Question paper not found");

    // 3. Issue 10-minute temporary signed link from private PYQS bucket
    const { data: signedData, error: signErr } = await sb.storage.from("PYQS").createSignedUrl(paper.storage_path, 600);
    if (signErr || !signedData?.signedUrl) throw new HttpError(500, "Failed to sign URL from storage bucket");

    return { title: paper.title, signedUrl: signedData.signedUrl };
  }
}
