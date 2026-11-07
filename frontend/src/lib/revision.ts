import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { chapterName, subjects } from "@/data/content";
import { dirs, files, titleize } from "./files";

const subjectNameFromSlug = (cls: 10 | 12, slug: string) => {
  const norm = slug.toLowerCase().replace(/[-_]+/g, " ").trim();
  const match = subjects.find(
    (s) => s.classLevel === cls && (s.name.toLowerCase() === norm || s.id.toLowerCase() === `${slug.toLowerCase()}-${cls}`)
  );
  return match ? match.name : titleize(slug);
};

/*
 * Revision material is plain files in frontend/public/revision, laid out as:
 *   public/revision/cheat-sheets/<class>/<subject>/<chapter>.pdf           (also .png .jpg .webp)
 *   public/revision/videos/<class>/<subject>/<chapter>.mp4                 (also .webm)
 *   public/revision/videos/<class>/<subject>/<chapter>--<title>.mp4        (optional title after two dashes)
 * Drop a file in and it appears on the Revision page. Later this moves to database storage.
 */
export type RevisionItem = {
  id: string;
  kind: "sheet" | "video";
  classLevel: 10 | 12;
  subject: string;
  subjectSlug: string;
  chapterSlug: string;
  chapter: string;
  title: string;
  url: string;
  ext: string;
  sizeKb: number;
};

const ROOT = path.join(process.cwd(), "public", "revision");
const SHEET_EXT = ["pdf", "png", "jpg", "jpeg", "webp"];
const VIDEO_EXT = ["mp4", "webm"];

async function scan(kind: "sheet" | "video"): Promise<RevisionItem[]> {
  const folder = kind === "sheet" ? "cheat-sheets" : "videos";
  const allowed = kind === "sheet" ? SHEET_EXT : VIDEO_EXT;
  const base = path.join(ROOT, folder);
  const out: RevisionItem[] = [];
  for (const cls of await dirs(base)) {
    if (cls !== "10" && cls !== "12") continue;
    const classLevel = Number(cls) as 10 | 12;
    for (const subjectSlug of await dirs(path.join(base, cls))) {
      const dir = path.join(base, cls, subjectSlug);
      for (const file of await files(dir)) {
        const match = /^(.+)\.([a-z0-9]+)$/i.exec(file);
        if (!match || !allowed.includes(match[2].toLowerCase())) continue;
        const [chapterSlug, ...rest] = match[1].split("--");
        const stat = await fs.stat(path.join(dir, file));
        out.push({
          id: `${kind}/${cls}/${subjectSlug}/${file}`,
          kind,
          classLevel,
          subject: subjectNameFromSlug(classLevel, subjectSlug),
          subjectSlug,
          chapterSlug,
          chapter: chapterName(chapterSlug) === chapterSlug ? titleize(chapterSlug) : chapterName(chapterSlug),
          title: rest.length ? titleize(rest.join(" ")) : "",
          url: `/revision/${folder}/${cls}/${encodeURIComponent(subjectSlug)}/${encodeURIComponent(file)}`,
          ext: match[2].toLowerCase(),
          sizeKb: Math.max(1, Math.round(stat.size / 1024)),
        });
      }
    }
  }
  return out.sort((a, b) => a.subject.localeCompare(b.subject) || a.chapter.localeCompare(b.chapter) || a.title.localeCompare(b.title));
}

export async function listRevision() {
  const [sheets, videos] = await Promise.all([scan("sheet"), scan("video")]);
  return { sheets, videos };
}