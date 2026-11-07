"use client";

import { useEffect, useState } from "react";
import ClassNote from "@/components/ClassNote";
import SheetShelf from "@/components/SheetShelf";
import { REVISION_SHEETS } from "@/data/revisionSheets";
import { useClassLevel } from "@/lib/useClassLevel";
import type { RevisionItem } from "@/lib/revision";

export default function RevisionBrowser({
  sheets,
  videos,
  initialChapter,
  initialTab,
}: {
  sheets: RevisionItem[];
  videos: RevisionItem[];
  initialChapter: string;
  initialTab: "sheets" | "videos";
}) {
  const [classLevel] = useClassLevel();
  const [tab, setTab] = useState<"sheets" | "videos">(initialTab);
  const [chapter, setChapter] = useState(initialChapter);

  // Strictly filter built-in revision sheets and file items to ONLY the student's current class (10 or 12)
  const classRevisionSheets = REVISION_SHEETS.filter((s) => s.classLevel === classLevel);
  const pool = (tab === "sheets" ? sheets : videos).filter((i) => i.classLevel === classLevel);

  // If the selected chapter does not belong to the student's current class (10 vs 12), clear it immediately
  useEffect(() => {
    if (!chapter) return;
    const belongsToCurrentClass =
      classRevisionSheets.some((s) => s.chapterSlug === chapter) ||
      pool.some((i) => i.chapterSlug === chapter);
    if (!belongsToCurrentClass) {
      setChapter("");
    }
  }, [classLevel, chapter, classRevisionSheets, pool]);

  const validChapter =
    chapter &&
    (classRevisionSheets.some((s) => s.chapterSlug === chapter) ||
      pool.some((i) => i.chapterSlug === chapter))
      ? chapter
      : "";

  const list = pool.filter((i) => !validChapter || i.chapterSlug === validChapter);
  const chapterName = validChapter
    ? classRevisionSheets.find((s) => s.chapterSlug === validChapter)?.chapterName ??
      pool.find((i) => i.chapterSlug === validChapter)?.chapter ??
      validChapter
    : "";

  const noun = tab === "sheets" ? "cheat sheets" : "short videos";
  const count = tab === "sheets" ? classRevisionSheets.length : list.length;

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Class {classLevel} Revision</h1>
          <p style={{ margin: 0 }}>
            Showing only Class {classLevel} chapter-wise formulas, important board questions, and printable cheat sheets.
          </p>
          <ClassNote classLevel={classLevel} />
        </div>
      </div>

      <div className="seg" role="group" aria-label="Type" style={{ alignSelf: "flex-start" }}>
        {(
          [
            ["sheets", `Class ${classLevel} Cheat sheets (${classRevisionSheets.length})`],
            ["videos", "Short videos"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`seg-btn ${tab === key ? "on" : ""}`}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {validChapter && (
        <p className="muted" style={{ margin: 0 }}>
          Focused on Class {classLevel} • <strong>{chapterName}</strong>.{" "}
          <button type="button" className="btn btn-ghost small" onClick={() => setChapter("")}>
            Show all Class {classLevel} chapters
          </button>
        </p>
      )}

      <SheetShelf
        key={`shelf-class-${classLevel}`}
        items={list}
        classLevel={classLevel}
        kind={tab}
        selectedChapter={validChapter}
        onSelectChapter={(slug) => setChapter(slug)}
      />

      <p className="muted" role="status">
        {count} Class {classLevel} {count === 1 ? noun.replace(/s$/, "") : noun}
      </p>

      {tab === "videos" && pool.length === 0 && (
        <div className="card">
          <h3>No {noun} for Class {classLevel} yet</h3>
          <p className="muted">They will appear here once they are added for Class {classLevel}.</p>
        </div>
      )}
    </div>
  );
}
