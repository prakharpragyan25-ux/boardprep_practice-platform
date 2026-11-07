import { supabase, supabaseConfigured } from "@/lib/supabase";

export type OpenRevisionPdfOptions = {
  chapterSlug: string;
  classLevel: 10 | 12;
  subjectSlug: string;
  pdfUrl?: string;
};

/**
 * Resolves a viewable/printable PDF URL for a revision sheet.
 * Requests a signed URL from Supabase Storage (via /api/revision/view or client-side Supabase),
 * checking REVISION_SHEETS and revision_sheets buckets, falling back to local static files.
 */
export async function getRevisionPdfSignedUrl(options: OpenRevisionPdfOptions): Promise<string> {
  const { chapterSlug, classLevel, subjectSlug, pdfUrl } = options;
  const localFallback = pdfUrl || `/revision/cheat-sheets/${classLevel}/${subjectSlug}/${chapterSlug}.pdf`;

  // 1. Request signed URL from backend API (which uses service-role key, bypassing RLS)
  try {
    let token = "";
    if (typeof window !== "undefined" && supabaseConfigured) {
      try {
        const client = supabase();
        const { data: { session } } = await client.auth.getSession();
        if (session?.access_token) {
          token = session.access_token;
        }
      } catch {}
    }

    const res = await fetch("/api/revision/view", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        chapterSlug,
        classLevel,
        subjectSlug,
        pdfUrl,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.signedUrl && !data.signedUrl.includes("/object/public/revision/")) {
        return data.signedUrl;
      }
      if (data?.url && !data.url.includes("/object/public/revision/")) {
        return data.url;
      }
    }
  } catch {
    // Backend API fetch failed; proceed to client-side Supabase checks
  }

  // 2. Client-side Supabase check with user's exact bucket names
  if (typeof window !== "undefined" && supabaseConfigured) {
    try {
      const client = supabase();
      const candidateBuckets = [
        process.env.NEXT_PUBLIC_REVISION_STORAGE_BUCKET,
        process.env.NEXT_PUBLIC_REVISION_BUCKET,
        "REVISION_SHEETS",
        "revision_sheets",
        "PYQS",
      ].filter(Boolean) as string[];

      const normSubject = (subjectSlug || "general").toLowerCase();
      const capitalizedSubject = normSubject.charAt(0).toUpperCase() + normSubject.slice(1);

      const candidatePaths = [
        pdfUrl?.replace(/^\/+/, "").replace(/^revision\//i, ""),
        `cheat-sheets/${classLevel}/${normSubject}/${chapterSlug}.pdf`,
        `cheat-sheets/${classLevel}/${capitalizedSubject}/${chapterSlug}.pdf`,
        `${classLevel}/${normSubject}/${chapterSlug}.pdf`,
        `${classLevel}/${capitalizedSubject}/${chapterSlug}.pdf`,
        `${normSubject}/${chapterSlug}.pdf`,
        `${chapterSlug}.pdf`,
      ].filter(Boolean) as string[];

      for (const bucket of candidateBuckets) {
        for (const cleanPath of candidatePaths) {
          try {
            const { data: signed, error: signErr } = await client.storage
              .from(bucket)
              .createSignedUrl(cleanPath, 3600);
            if (!signErr && signed?.signedUrl) {
              return signed.signedUrl;
            }
          } catch {}
        }
      }
    } catch {}
  }

  // 3. Fallback to local static file so the student always sees the PDF without errors
  return localFallback;
}
