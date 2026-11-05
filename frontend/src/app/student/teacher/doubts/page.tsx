"use client";

import { useState } from "react";
import { DOUBTS, className, inSel, useClassChoice, useStored } from "@/components/teacher/teacher";

/* Open doubts for the chosen class, oldest first. An answer is saved in this browser until the doubts backend serves teachers. */
export default function DoubtsPage() {
  const { sel } = useClassChoice();
  const [answers, setAnswers] = useStored<Record<string, string>>("boardprep.teacher.doubtAnswers", {});
  const [open, setOpen] = useState("");
  const [draft, setDraft] = useState("");
  const list = DOUBTS.filter((d) => inSel(sel, d.classId)).sort((a, b) => b.days - a.days);

  const save = (id: string) => {
    if (!draft.trim()) return;
    setAnswers({ ...answers, [id]: draft.trim() });
    setOpen("");
    setDraft("");
  };

  return (
    <section className="card tch-block">
      <h2>Doubts</h2>
      {list.length === 0 ? (
        <p className="muted">No open doubts.</p>
      ) : (
        <ul className="tch-list">
          {list.map((d) => (
            <li key={d.id} className="tch-item tch-col">
              <span>
                <b>{d.student}</b> <span className="tch-class">{className(d.classId)}</span>
                <small>
                  {d.text} · {d.days === 0 ? "today" : `${d.days} day${d.days > 1 ? "s" : ""} ago`}
                </small>
              </span>
              {answers[d.id] ? (
                <p className="tch-answer"><b>Your answer:</b> {answers[d.id]}</p>
              ) : open === d.id ? (
                <>
                  <label className="tch-label" htmlFor={`ans-${d.id}`}>Your answer</label>
                  <textarea id={`ans-${d.id}`} className="tch-input" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
                  <span className="tch-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setOpen("")}>Cancel</button>
                    <button type="button" className="btn btn-primary" onClick={() => save(d.id)}>Save answer</button>
                  </span>
                </>
              ) : (
                <span className="tch-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => { setOpen(d.id); setDraft(""); }}>Answer</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="notice" role="status">Answers are saved on this device only for now. The student does not receive them yet.</p>
    </section>
  );
}
