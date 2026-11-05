export type Paper = {
  id: string;
  title: string;
  classLevel: 10 | 12;
  subject: string;
  subjectSlug: string;
  year: number;
  storagePath: string;
};

/** Asks the backend for the paper list (the website forwards /api to it, see frontend/next.config.ts). */
export async function fetchPapers(): Promise<Paper[]> {
  const res = await fetch("/api/pyqs", { cache: "no-store" });
  if (!res.ok) throw new Error("Could not load the papers. Please try again.");
  return ((await res.json()) as { papers: Paper[] }).papers;
}
