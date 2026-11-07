import { getSupabaseAdmin, backendSupabaseConfigured } from "../config/supabaseAdmin";

export type RevisionPdfRequest = {
  chapterSlug?: string;
  classLevel?: number;
  subjectSlug?: string;
  pdfUrl?: string;
  userJwtToken?: string;
};

export type RevisionPdfResult = {
  title: string;
  signedUrl: string;
  url: string;
  bucket?: string;
  storagePath?: string;
  source: "supabase-signed" | "supabase-public" | "local-static" | "direct";
};

const SUBJECT_ALIASES: Record<string, string[]> = {
  maths: ["maths", "Maths", "mathematics", "Mathematics"],
  mathematics: ["mathematics", "Mathematics", "maths", "Maths"],
  science: ["science", "Science"],
  "social-science": ["social-science", "Social Science", "social_science", "Social-Science", "SocialScience"],
  english: ["english", "English"],
  physics: ["physics", "Physics"],
  chemistry: ["chemistry", "Chemistry"],
  hindi: ["hindi", "Hindi"],
  ai: ["ai", "AI", "Artificial Intelligence", "Artificial_Intelligence"],
};

function getCandidateBuckets(): string[] {
  const buckets: string[] = [];

  const envBuckets = [
    process.env.REVISION_STORAGE_BUCKET,
    process.env.REVISION_BUCKET,
    process.env.NEXT_PUBLIC_REVISION_STORAGE_BUCKET,
    process.env.NEXT_PUBLIC_REVISION_BUCKET,
    process.env.SUPABASE_REVISION_BUCKET,
    process.env.SUPABASE_STORAGE_BUCKET,
  ];

  for (const b of envBuckets) {
    if (b && typeof b === "string" && b.trim()) {
      buckets.push(b.trim());
    }
  }

  // Supabase bucket names matching user dashboard (REVISION_SHEETS, revision_sheets, PYQS)
  const defaults = [
    "REVISION_SHEETS",
    "revision_sheets",
    "PYQS",
    "MOCKS",
    "revision",
    "cheat-sheets",
    "revision-sheets",
    "papers",
    "pdfs",
    "materials",
    "public",
  ];
  for (const d of defaults) {
    buckets.push(d);
  }

  return Array.from(new Set(buckets));
}

function getCandidatePaths(chapterSlug: string, classLevel: number, subjectSlug: string, pdfUrl?: string): string[] {
  const paths: string[] = [];

  // 1. If pdfUrl is provided, clean and try variations
  if (pdfUrl) {
    const clean = pdfUrl.replace(/^\/+/, "");
    paths.push(clean);
    const noRev = clean.replace(/^revision\//i, "");
    paths.push(noRev);
    const noCheat = noRev.replace(/^cheat-sheets\//i, "");
    paths.push(noCheat);
    const basename = clean.split("/").pop();
    if (basename) paths.push(basename);
  }

  // 2. Subject variations (lowercase, capitalized, aliases)
  const normSubject = (subjectSlug || "general").toLowerCase();
  const subjectList = SUBJECT_ALIASES[normSubject] || [normSubject];

  for (const sub of subjectList) {
    paths.push(`cheat-sheets/${classLevel}/${sub}/${chapterSlug}.pdf`);
    paths.push(`${classLevel}/${sub}/${chapterSlug}.pdf`);
    paths.push(`revision/cheat-sheets/${classLevel}/${sub}/${chapterSlug}.pdf`);
    paths.push(`revision/${classLevel}/${sub}/${chapterSlug}.pdf`);
    paths.push(`${sub}/${chapterSlug}.pdf`);
  }

  // 3. Flat and direct chapter names
  paths.push(`${chapterSlug}.pdf`);
  paths.push(`${classLevel}-${normSubject}-${chapterSlug}.pdf`);
  paths.push(`${classLevel}/${chapterSlug}.pdf`);

  // Strip any leading slashes and de-duplicate
  return Array.from(new Set(paths.map((p) => p.replace(/^\/+/, "")))).filter(Boolean);
}

export class RevisionService {
  /**
   * Resolves a downloadable / viewable PDF URL for a revision cheat sheet.
   * Checks Supabase Storage buckets (REVISION_SHEETS, revision_sheets, PYQS)
   * creating a signed URL with service-role key, and falls back to local static files.
   */
  static async getSignedRevisionPdfUrl(input: RevisionPdfRequest): Promise<RevisionPdfResult> {
    const chapterSlug = (input.chapterSlug ?? "").trim();
    const classLevel = Number(input.classLevel ?? 10) as 10 | 12;
    const subjectSlug = (input.subjectSlug ?? "general").trim();
    const pdfUrl = (input.pdfUrl ?? "").trim();
    const title = chapterSlug
      ? chapterSlug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
      : "Revision Sheet";

    const fallbackUrl = pdfUrl.startsWith("/")
      ? pdfUrl
      : `/revision/cheat-sheets/${classLevel}/${subjectSlug || "general"}/${chapterSlug || "sheet"}.pdf`;

    // If an external non-Supabase URL was supplied, return directly
    if (/^https?:\/\//i.test(pdfUrl) && !pdfUrl.includes("/storage/v1/object/")) {
      return {
        title,
        signedUrl: pdfUrl,
        url: pdfUrl,
        source: "direct",
      };
    }

    if (!backendSupabaseConfigured) {
      return {
        title,
        signedUrl: fallbackUrl,
        url: fallbackUrl,
        source: "local-static",
      };
    }

    try {
      const db = getSupabaseAdmin();

      // If pdfUrl is a direct Supabase Storage URL, parse the bucket and path
      const supabaseUrlMatch = pdfUrl.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?.*)?$/);
      if (supabaseUrlMatch) {
        const bucket = decodeURIComponent(supabaseUrlMatch[1]);
        const storagePath = decodeURIComponent(supabaseUrlMatch[2]).replace(/^\/+/, "");
        try {
          const { data: signed, error: signErr } = await db.storage.from(bucket).createSignedUrl(storagePath, 3600);
          if (!signErr && signed?.signedUrl) {
            return {
              title,
              signedUrl: signed.signedUrl,
              url: signed.signedUrl,
              bucket,
              storagePath,
              source: "supabase-signed",
            };
          }
        } catch {}
      }

      const candidatePaths = getCandidatePaths(chapterSlug, classLevel, subjectSlug, pdfUrl);

      // Check if a database row exists in public.papers
      try {
        const { data: paperRow } = await db
          .from("papers")
          .select("storage_path")
          .eq("class_level", classLevel)
          .ilike("storage_path", `%${chapterSlug}%`)
          .maybeSingle();
        if (paperRow?.storage_path) {
          candidatePaths.unshift(paperRow.storage_path.replace(/^\/+/, ""));
        }
      } catch {}

      const candidateBuckets = getCandidateBuckets();

      // Search through candidate buckets and paths to find the file and create a signed URL
      for (const bucket of candidateBuckets) {
        for (const cleanPath of candidatePaths) {
          try {
            const { data: signed, error: signErr } = await db.storage.from(bucket).createSignedUrl(cleanPath, 3600);
            if (!signErr && signed?.signedUrl) {
              return {
                title,
                signedUrl: signed.signedUrl,
                url: signed.signedUrl,
                bucket,
                storagePath: cleanPath,
                source: "supabase-signed",
              };
            }
          } catch {}
        }
      }
    } catch (err) {
      console.warn("[revisionService] Failed resolving Supabase storage signed URL:", err);
    }

    // Fallback to local static revision cheat sheet
    return {
      title,
      signedUrl: fallbackUrl,
      url: fallbackUrl,
      source: "local-static",
    };
  }
}
