"use client";

import { useState } from "react";
import ClassSwitch from "@/components/ClassSwitch";
import Icon from "@/components/Icon";
import { useClassLevel } from "@/lib/useClassLevel";
import type { Paper } from "@/lib/papers";

const size = (kb: number) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);

export default function PaperBrowser({ papers }: { papers: Paper[] }) {
  const [classLevel, setClassLevel] = useClassLevel();
  const [year, setYear] = useState("");
  const [subject, setSubject] = useState("");

  const forClass = papers.filter((p) => p.classLevel === classLevel);
  const years = [...new Set(forClass.map((p) => p.year))].sort((a, b) => b - a);
  const subjects = [...new Map(forClass.map((p) => [p.subjectSlug, p.subject])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const list = forClass.filter((p) => (!year || p.year === Number(year)) && (!subject || p.subjectSlug === subject));
  const filtering = year !== "" || subject !== "";

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Previous-year papers</h1>
          <p style={{ margin: 0 }}>Original CBSE board papers as PDF. Filter by year and subject.</p>
        </div>
        <ClassSwitch
          value={classLevel}
          onChange={(c) => {
            setClassLevel(c);
            setYear("");
            setSubject("");
          }}
        />
      </div>

      <div className="card filterbar" role="group" aria-label="Filter papers">
        <span className="funnel">
          <Icon name="funnel" size={20} />
          Filter
        </span>
        <label className="field">
          <span>Year</span>
          <select className="select" value={year} onChange={(e) => setYear(e.target.value)} disabled={years.length === 0}>
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Subject</span>
          <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)} disabled={subjects.length === 0}>
            <option value="">All subjects</option>
            {subjects.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>
        </label>
        {filtering && (
          <button type="button" className="btn btn-ghost" style={{ marginBottom: "1rem" }} onClick={() => { setYear(""); setSubject(""); }}>
            Clear
          </button>
        )}
      </div>

      <p className="muted" role="status">
        {list.length} {list.length === 1 ? "paper" : "papers"}
      </p>

      {forClass.length === 0 ? (
        <div className="card">
          <h3>No Class {classLevel} papers yet</h3>
          <p className="muted">Papers will appear here once they are added.</p>
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <h3>No paper matches this filter</h3>
          <p className="muted">Try another year or subject.</p>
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