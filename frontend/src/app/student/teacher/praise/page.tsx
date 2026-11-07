"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import CardDoodle from "@/components/CardDoodle";
import { STUDENTS, className, inSel, scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

const TEMPLATES = [
  "Great improvement this week",
  "Consistent practice, keep going",
  "Thank you for helping a classmate",
  "Top score in the mock test",
];
type Sent = { id: string; student: string; classId: string; text: string; at: number };

/* One-tap kind messages. Praise works better than reminders, so it sits in its own card. */
export default function PraisePage() {
  const { sel } = useClassChoice();
  const students = STUDENTS.filter((s) => inSel(sel, s.classId));
  const [sent, setSent, ready] = useStored<Sent[]>("boardprep.teacher.praise", []);
  const [who, setWho] = useState("");
  const [what, setWhat] = useState(TEMPLATES[0]);
  if (!ready) return null;
  const pick = students.find((s) => s.id === who) ?? students[0];

  const send = () => {
    if (!pick) return;
    setSent(
      [{ id: String(Date.now()), student: pick.name, classId: pick.classId, text: what, at: Date.now() }, ...sent].slice(
        0,
        30
      )
    );
  };

  return (
    <section className="card tinted a-sand has-doodle tch-block">
      <CardDoodle name="atom" />
      <div className="tch-block-head">
        <span className="offer-ico">
          <Icon name="sparkle" size={22} />
        </span>
        <div>
          <h2>Shout-outs</h2>
          <p className="muted tch-lead">Send a cheerful note of encouragement to a student in {scopeText(sel)}.</p>
        </div>
      </div>
      <div className="tch-req">
        <div>
          <label className="tch-label" htmlFor="pr-who">
            Student
          </label>
          <select id="pr-who" className="select" value={pick?.id ?? ""} onChange={(e) => setWho(e.target.value)}>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({className(s.classId)})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="tch-label" htmlFor="pr-what">
            Message
          </label>
          <select id="pr-what" className="select" value={what} onChange={(e) => setWhat(e.target.value)}>
            {TEMPLATES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <button type="button" className="btn btn-primary tch-send" disabled={!pick} onClick={send}>
        Send shout-out
      </button>
      {sent.length > 0 && (
        <ul className="tch-list" style={{ marginTop: "1rem" }}>
          {sent.map((s) => (
            <li key={s.id} className="tch-item">
              <span>
                <b>{s.student}</b> <span className="tch-class">{className(s.classId)}</span>
                <small>{s.text}</small>
              </span>
              <span className="tch-tag mid">Not delivered</span>
            </li>
          ))}
        </ul>
      )}
      <p className="notice" role="status">
        Saved on this device only for now. The student does not receive it yet.
      </p>
    </section>
  );
}
