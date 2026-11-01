"use client";

import type { Question } from "@/lib/types";
import { chapterName } from "@/data/content";

/* What a student will see, with the answers shown for the teacher. */
export default function TestPreview({
  title,
  durationMinutes,
  questions,
  onClose,
}: {
  title: string;
  durationMinutes: number;
  questions: Question[];
  onClose: () => void;
}) {
  const total = questions.reduce((s, q) => s + q.marks, 0);
  return (
    <div className="modal-wrap" role="dialog" aria-modal="true" aria-labelledby="preview-title">
      <div className="card modal" style={{ maxWidth: 640, maxHeight: "85vh", overflowY: "auto" }}>
        <p className="label">Preview, answers shown</p>
        <h2 id="preview-title">{title || "Untitled test"}</h2>
        <p className="muted">
          {questions.length} questions, {total} marks, {durationMinutes} minutes
        </p>
        <ol className="stack" style={{ listStyle: "none", padding: 0, margin: "1rem 0", gap: "1rem" }}>
          {questions.map((q, i) => (
            <li key={q.id} style={{ borderTop: i ? "1px solid var(--line)" : 0, paddingTop: i ? "1rem" : 0 }}>
              <p className="muted" style={{ margin: 0 }}>
                Question {i + 1}, {q.marks} {q.marks === 1 ? "mark" : "marks"}, {chapterName(q.chapterId)}
              </p>
              <p style={{ color: "var(--ink)", margin: "0.2rem 0 0.4rem" }}>{q.text}</p>
              {q.type === "mcq" ? (
                <ul>
                  {q.options?.map((o, k) => (
                    <li key={k} className="list-row" style={{ padding: "0.3rem 0" }}>
                      <span>
                        {String.fromCharCode(65 + k)}. {o}
                      </span>
                      {k === q.correctOptionIndex && <strong>Correct answer</strong>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ margin: 0 }}>
                  <strong style={{ color: "var(--ink)" }}>Sample answer:</strong> {q.sampleAnswer}
                </p>
              )}
            </li>
          ))}
        </ol>
        <button className="btn btn-primary" onClick={onClose}>
          Close preview
        </button>
      </div>
    </div>
  );
}