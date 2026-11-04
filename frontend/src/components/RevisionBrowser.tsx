"use client";

import { useState } from "react";
import ClassNote from "@/components/ClassNote";
import RevisionBooks from "@/components/RevisionBooks";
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

  const pool = (tab === "sheets" ? sheets : videos).filter((i) => i.classLevel === classLevel);
  const list = pool.filter((i) => !chapter || i.chapterSlug === chapter);
  const chapterName = chapter ? pool.find((i) => i.chapterSlug === chapter)?.chapter ?? chapter : "";
  const noun = tab === "sheets" ? "cheat sheets" : "short videos";

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Revision</h1>
          <p style={{ margin: 0 }}>Cheat sheets and short videos for a quick revision before the paper.</p>
          <ClassNote classLevel={classLevel} />
        </div>
      </div>

      <div className="seg" role="group" aria-label="Type" style={{ alignSelf: "flex-start" }}>
        {(
          [
            ["sheets", "Cheat sheets"],
            ["videos", "Short videos"],
          ] as const
        ).map(([key, label]) => (
          <button key={key} type="button" className={`seg-btn ${tab === key ? "on" : ""}`} aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {chapter && (
        <p className="muted" style={{ margin: 0 }}>
          Showing {chapterName}.{" "}
          <button type="button" className="btn btn-ghost small" onClick={() => setChapter("")}>Show every chapter</button>
        </p>
      )}

      <p className="muted" style={{ margin: 0 }}>Tap a book, then tap a page to open it.</p>
      <RevisionBooks items={list} classLevel={classLevel} kind={tab} />

      <p className="muted" role="status">
        {list.length} {list.length === 1 ? noun.replace(/s$/, "") : noun}
      </p>

      {pool.length === 0 && (
        <div className="card">
          <h3>No {noun} for Class {classLevel} yet</h3>
          <p className="muted">They will appear here once they are added.</p>
        </div>
      )}
    </div>
  );
}
