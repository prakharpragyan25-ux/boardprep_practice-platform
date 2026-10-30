"use client";

import { useMemo, useState } from "react";
import { chapterName, questions, subjects } from "@/data/content";
import { useClassLevel } from "@/lib/useClassLevel";
import type { Question } from "@/lib/types";

function QuestionCard({ q }: { q: Question }) {
  const [shown, setShown] = useState(false);
  return (
    <li className="card">
      <div className="row-between">
        <span className="muted">
          {chapterName(q.chapterId)}, {q.marks} {q.marks === 1 ? "mark" : "marks"}
        </span>
        <span className="tag">{q.sourceLabel === "verified-pyq" ? `Verified PYQ ${q.sourceYear ?? ""}` : "Sample question"}</span>
      </div>
      <p style={{ color: "var(--ink)", margin: "0.5rem 0" }}>{q.text}</p>

      {q.type === "mcq" && (
        <ul>
          {q.options?.map((o, i) => (
            <li key={o} className={`option ${shown && i === q.correctOptionIndex ? "good" : ""}`} style={{ cursor: "default" }}>
              <span>{String.fromCharCode(65 + i)}.</span>
              <span>{o}</span>
              {shown && i === q.correctOptionIndex && <strong style={{ marginLeft: "auto" }}>Correct</strong>}
            </li>
          ))}
        </ul>
      )}

      <button className="btn btn-ghost" style={{ marginTop: "0.8rem", minHeight: 36 }} onClick={() => setShown((s) => !s)} aria-expanded={shown}>
        {shown ? "Hide answer" : "Show answer"}
      </button>
      {shown && (
        <div style={{ marginTop: "0.8rem" }}>
          {q.type === "short-answer" && (
            <p>
              <strong style={{ color: "var(--ink)" }}>Sample answer:</strong> {q.sampleAnswer}
            </p>
          )}
          {q.explanation && <p>{q.explanation}</p>}
        </div>
      )}
    </li>
  );
}

export default function PyqPage() {
  const [classLevel, setClassLevel] = useClassLevel();
  const [subjectId, setSubjectId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [type, setType] = useState("");

  const classSubjects = subjects.filter((s) => s.classLevel === classLevel);
  const chapters = classSubjects.find((s) => s.id === subjectId)?.chapters ?? [];

  const list = useMemo(
    () =>
      questions.filter(
        (q) =>
          q.classLevel === classLevel &&
          (!subjectId || q.subjectId === subjectId) &&
          (!chapterId || q.chapterId === chapterId) &&
          (!type || q.type === type),
      ),
    [classLevel, subjectId, chapterId, type],
  );

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>Questions</h1>
        <p>Browse by class, subject and chapter. Every question here is a sample until verified papers are added.</p>
      </div>

      <div className="card grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        <label className="field" style={{ margin: 0 }}>
          <span>Class</span>
          <select
            className="select"
            value={classLevel}
            onChange={(e) => {
              setClassLevel(Number(e.target.value) as 10 | 12);
              setSubjectId("");
              setChapterId("");
            }}
          >
            <option value={10}>Class 10</option>
            <option value={12}>Class 12</option>
          </select>
        </label>
        <label className="field" style={{ margin: 0 }}>
          <span>Subject</span>
          <select className="select" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(""); }}>
            <option value="">All subjects</option>
            {classSubjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="field" style={{ margin: 0 }}>
          <span>Chapter</span>
          <select className="select" value={chapterId} onChange={(e) => setChapterId(e.target.value)} disabled={!subjectId}>
            <option value="">All chapters</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="field" style={{ margin: 0 }}>
          <span>Type</span>
          <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="mcq">Multiple choice</option>
            <option value="short-answer">Short answer</option>
          </select>
        </label>
      </div>

      <p className="muted" role="status">
        {list.length} {list.length === 1 ? "question" : "questions"}
      </p>

      {list.length === 0 ? (
        <div className="card">
          <h3>No questions here yet</h3>
          <p className="muted">There are no sample questions for this selection. Try another chapter or class.</p>
        </div>
      ) : (
        <ul className="stack">
          {list.map((q) => (
            <QuestionCard key={q.id} q={q} />
          ))}
        </ul>
      )}
    </div>
  );
}
