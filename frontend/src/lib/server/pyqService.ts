import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});

export class PyqService {
  /**
   * Generates a temporary signed URL for a student after verifying their session token.
   */
  static async getSignedPaperUrl(userJwtToken: string, paperId: string) {
    // 1. Verify student session
    const {
      data: { user },
      error: authErr,
    } = await supabaseAdmin.auth.getUser(userJwtToken);

    if (authErr || !user) {
      throw new Error("Unauthorized: Invalid student session");
    }

    // 2. Fetch storage path
    const { data: paper, error: dbErr } = await supabaseAdmin
      .from("papers")
      .select("title, storage_path")
      .eq("id", paperId)
      .single();

    if (dbErr || !paper) {
      throw new Error("Question paper not found");
    }

    // 3. Issue 10-minute temporary signed link from private PYQS bucket
    const { data: signedData, error: signErr } = await supabaseAdmin.storage
      .from("PYQS")
      .createSignedUrl(paper.storage_path, 600);

    if (signErr || !signedData?.signedUrl) {
      throw new Error("Failed to sign URL from storage bucket");
    }

    return {
      title: paper.title,
      signedUrl: signedData.signedUrl,
    };
  }
}