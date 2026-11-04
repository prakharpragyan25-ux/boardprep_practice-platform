import "server-only";
import { createClient } from "@supabase/supabase-js";

export type Paper = {
  id: string;
  title: string;
  classLevel: 10 | 12;
  subject: string;
  subjectSlug: string;
  year: number;
  storagePath: string;
};

const SUBJECT_LABELS: Record<string, string> = {
  maths: "Mathematics",
  science: "Science",
  "social-science": "Social Science",
  hindi: "Hindi",
  ai: "Artificial Intelligence",
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");

const supabaseServer = createClient(supabaseUrl, supabaseKey);

export async function listPapers(): Promise<Paper[]> {
  const { data, error } = await supabaseServer
    .from("papers")
    .select("id, title, class_level, subject_id, year, storage_path")
    .order("title", { ascending: true });

  if (error || !data) {
    console.error("Failed to load papers:", error);
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    title: row.title,
    classLevel: row.class_level as 10 | 12,
    subject: SUBJECT_LABELS[row.subject_id] || row.subject_id,
    subjectSlug: row.subject_id.toLowerCase(),
    year: row.year,
    storagePath: row.storage_path,
  }));
}