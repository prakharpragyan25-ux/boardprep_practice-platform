"use client";

import { useState } from "react";
import ClassSwitch from "@/components/ClassSwitch";
import CardDoodle from "@/components/CardDoodle";
import Icon from "@/components/Icon";
import { useClassLevel } from "@/lib/useClassLevel";
import type { RevisionItem } from "@/lib/revision";

const size = (kb: number) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
const isImage = (ext: string) => ["png", "jpg", "jpeg", "webp"].includes(ext);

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
  const [classLevel, setClassLevel] = useClassLevel();
  const [tab, setTab] = useState<"sheets" | "videos">(initialTab);
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState(initialChapter);

  const all = [...sheets, ...videos].filter((i) => i.classLevel === classLevel);
  const subjects = [...new Map(all.map((i) => [i.subjectSlug, i.subject])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const chapters = [...new Map(all.filter((i) => !subject || i.subjectSlug === subject).map((i) => [i.chapterSlug, i.chapter])).entries()].sort((a, b) => a[1].localeCompare(b[1]));

  const pool = (tab === "sheets" ? sheets : videos).filter((i) => i.classLevel === classLevel);
  const list = pool.filter((i) => (!subject || i.subjectSlug === subject) && (!chapter || i.chapterSlug === chapter));
  const filtering = subject !== "" || chapter !== "";
  const noun = tab === "sheets" ? "cheat sheets" : "short videos";

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Revision</h1>
          <p style={{ margin: 0 }}>Cheat sheets and short videos for a quick revision before the paper.</p>
        </div>
        <ClassSwitch
          value={classLevel}
          onChange={(c) => {
            setClassLevel(c);
            setSubject("");
            setChapter("");
          }}
        />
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

      <div className="card filterbar" role="group" aria-label="Filter revision material">
        <span className="funnel">
          <Icon name="funnel" size={20} />
          Filter
        </span>
        <label className="field">
          <span>Subject</span>
          <select className="select" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); }} disabled={subjects.length === 0}>
            <option value="">All subjects</option>
            {subjects.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Chapter</span>
          <select className="select" value={chapter} onChange={(e) => setChapter(e.target.value)} disabled={chapters.length === 0}>
            <option value="">All chapters</option>
            {chapters.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>
        </label>
        {filtering && (
          <button type="button" className="btn btn-ghost" style={{ marginBottom: "1rem" }} onClick={() => { setSubject(""); setChapter(""); }}>
            Clear
          </button>
        )}
      </div>

      <p className="muted" role="status">
        {list.length} {list.length === 1 ? noun.replace(/s$/, "") : noun}
      </p>

      {pool.length === 0 ? (
        <div className="card">
          <h3>No {noun} for Class {classLevel} yet</h3>
          <p className="muted">They will appear here once they are added.</p>
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <h3>Nothing matches this filter</h3>
          <p className="muted">Try another subject or chapter.</p>
        </div>
      ) : (
        <ul className="grid2">
          {list.map((i) => (
            <li key={i.id} className={`card tinted has-doodle ${tab === "sheets" ? "a-sand" : "a-blue"}`}>
              <CardDoodle name={tab === "sheets" ? "book" : "atom"} />
              {i.kind === "video" ? (
                <video className="media" controls preload="metadata" src={i.url} aria-label={`${i.chapter} video`} />
              ) : isImage(i.ext) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="media" src={i.url} alt={`${i.chapter} cheat sheet`} />
              ) : null}
              <p className="label" style={{ marginTop: "0.6rem" }}>
                {i.subject}, Class {i.classLevel}
              </p>
              <h3>{i.title || i.chapter}</h3>
              {i.title && <p className="muted" style={{ margin: 0 }}>{i.chapter}</p>}
              {i.kind === "sheet" && (
                <>
                  <p className="muted">{i.ext.toUpperCase()}, {size(i.sizeKb)}</p>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <a href={i.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Open</a>
                    <a href={i.url} download className="btn btn-ghost">Download</a>
                  </div>
                </>
              )}
              {i.kind === "video" && <p className="muted">{size(i.sizeKb)}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}