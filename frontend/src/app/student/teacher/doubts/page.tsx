"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import CardDoodle from "@/components/CardDoodle";
import { DOUBTS, className, inSel, scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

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
    <section className="card tinted a-copper has-doodle tch-block">
      <CardDoodle name="pencil" />
      <div className="tch-block-head">
        <span className="offer-ico">
          <Icon name="doubt" size={22} />
        </span>
        <div>
          <h2>Student doubts</h2>
          <p className="muted tch-lead">
            Questions from {scopeText(sel)}, oldest first so no student waits too long.
          </p>
        </div>
      </div>
      {list.length === 0 ? (
        <p className="muted">No open doubts for this class.</p>
      ) : (
        <ul className="tch-list">
          {list.map((d) => (
            <li key={d.id} className="tch-item tch-col">
              <div className="tch-item-top">
                <span>
                  <b>{d.student}</b> <span className="tch-class">{className(d.classId)}</span>
                  <small>
                    {d.text} · {d.days === 0 ? "today" : `${d.days} day${d.days > 1 ? "s" : ""} ago`}
                  </small>
                </span>
                <span className={`tch-tag ${answers[d.id] ? "ok" : "low"}`}>
                  {answers[d.id] ? "Answered" : "Open"}
                </span>
              </div>
              {answers[d.id] ? (
                <p className="tch-answer">
                  <b>Your answer:</b> {answers[d.id]}
                </p>
              ) : open === d.id ? (
                <>
                  <label className="tch-label" htmlFor={`ans-${d.id}`}>
                    Your answer
                  </label>
                  <textarea
                    id={`ans-${d.id}`}
                    className="tch-input"
                    rows={3}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a warm, clear explanation..."
                  />
                  <span className="tch-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setOpen("")}>
                      Cancel
                    </button>
                    <button type="button" className="btn btn-primary" onClick={() => save(d.id)}>
                      Save answer
                    </button>
                  </span>
                </>
              ) : (
                <span className="tch-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setOpen(d.id);
                      setDraft("");
                    }}
                  >
                    Answer doubt
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="notice" role="status">
        Answers are saved on this device only for now. The student does not receive them yet.
      </p>
    </section>
  );
}
