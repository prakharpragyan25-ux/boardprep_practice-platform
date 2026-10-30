import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";

/*
 * Previous-year papers are plain PDF files in frontend/public/papers, laid out as:
 *   public/papers/<class>/<subject>/<year>.pdf            e.g. 10/maths/2024.pdf
 *   public/papers/<class>/<subject>/<year>-<label>.pdf    e.g. 10/maths/2024-set-1.pdf
 * Drop a file in and it appears on the page. Later this moves to database storage.
 */
export type Paper = {
  id: string;
  classLevel: 10 | 12;
  subject: string;
  subjectSlug: string;
  year: number;
  label: string;
  url: string;
  sizeKb: number;
};

const ROOT = path.join(process.cwd(), "public", "papers");

const titleize = (slug: string) => {
  const spaced = slug.replace(/[-_]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

async function dirs(p: string) {
  try {
    return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
}

export async function listPapers(): Promise<Paper[]> {
  const papers: Paper[] = [];
  for (const cls of await dirs(ROOT)) {
    if (cls !== "10" && cls !== "12") continue;
    for (const subjectSlug of await dirs(path.join(ROOT, cls))) {
      const folder = path.join(ROOT, cls, subjectSlug);
      for (const file of await fs.readdir(folder)) {
        const match = /^(\d{4})(?:[-_ ](.+))?\.pdf$/i.exec(file);
        if (!match) continue;
        const stat = await fs.stat(path.join(folder, file));
        papers.push({
          id: `${cls}/${subjectSlug}/${file}`,
          classLevel: Number(cls) as 10 | 12,
          subject: titleize(subjectSlug),
          subjectSlug,
          year: Number(match[1]),
          label: match[2] ? titleize(match[2]) : "",
          url: `/papers/${cls}/${encodeURIComponent(subjectSlug)}/${encodeURIComponent(file)}`,
          sizeKb: Math.max(1, Math.round(stat.size / 1024)),
        });
      }
    }
  }
  return papers.sort((a, b) => b.year - a.year || a.subject.localeCompare(b.subject) || a.label.localeCompare(b.label));
}