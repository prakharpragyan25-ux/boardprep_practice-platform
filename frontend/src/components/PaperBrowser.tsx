"use client";

import ClassNote from "@/components/ClassNote";
import PaperFolders from "@/components/PaperFolders";
import { useClassLevel } from "@/lib/useClassLevel";
import type { Paper } from "@/lib/papers";

const size = (kb: number) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);

export default function PaperBrowser({ papers }: { papers: Paper[] }) {
  const [classLevel] = useClassLevel();
  const list = papers.filter((p) => p.classLevel === classLevel);

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Previous-year papers</h1>
          <p style={{ margin: 0 }}>Original CBSE board papers as PDF. Pick a year folder, then a subject.</p>
          <ClassNote classLevel={classLevel} />
        </div>
      </div>

      <PaperFolders papers={list} classLevel={classLevel} />

      <p className="muted" role="status">
        {list.length} {list.length === 1 ? "paper" : "papers"}
      </p>

      {list.length === 0 ? (
        <div className="card">
          <h3>No Class {classLevel} papers yet</h3>
          <p className="muted">Papers will appear here once they are added.</p>
        </div>
      ) : (
        <ul className="stack" style={{ gap: "0.75rem" }}>
          {list.map((p) => (
            <li key={p.id} className="card row-between">
              <div>
                <h3 style={{ marginBottom: "0.2rem" }}>
                  {p.subject} {p.year}
                  {p.label && <span className="muted"> ({p.label})</span>}
                </h3>
                <span className="muted">
                  <span className="tag">CBSE</span> Class {p.classLevel}, board examination paper, PDF, {size(p.sizeKb)}
                </span>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  Open paper
                </a>
                <a href={p.url} download className="btn btn-ghost">
                  Download
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}