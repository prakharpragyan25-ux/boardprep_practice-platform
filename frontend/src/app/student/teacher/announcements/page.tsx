"use client";

import { useState } from "react";
import { scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

type Note = { id: string; text: string; pinned: boolean; at: number };

/* Post a message for a class: exam dates, tips, reminders. A pinned note stays on top. */
export default function AnnouncementsPage() {
  const { sel } = useClassChoice();
  const [all, setAll, ready] = useStored<Record<string, Note[]>>("boardprep.teacher.announce", {});
  const [text, setText] = useState("");
  if (!ready) return null;
  const mine = all[sel] ?? [];
  const notes = [...mine].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
  const save = (list: Note[]) => setAll({ ...all, [sel]: list });
  const post = () => {
    if (!text.trim()) return;
    save([{ id: String(Date.now()), text: text.trim(), pinned: false, at: Date.now() }, ...mine]);
    setText("");
  };

  return (
    <section className="card tch-block">
      <h2>Announcements</h2>
      <p className="muted tch-lead">Posting to {scopeText(sel)}.</p>
      <label className="tch-label" htmlFor="an-text">Message</label>
      <textarea id="an-text" className="tch-input" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: Unit test on Friday, chapters 3 and 4." />
      <button type="button" className="btn btn-primary tch-send" onClick={post}>Post</button>
      {notes.length > 0 && (
        <ul className="tch-list" style={{ marginTop: "0.8rem" }}>
          {notes.map((n) => (
            <li key={n.id} className="tch-item">
              <span>
                {n.pinned && <span className="tch-tag low">Pinned</span>} {n.text}
                <small>{new Date(n.at).toLocaleDateString()}</small>
              </span>
              <span className="tch-actions">
                <button type="button" className="btn btn-ghost" onClick={() => save(mine.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)))}>{n.pinned ? "Unpin" : "Pin"}</button>
                <button type="button" className="btn btn-ghost" onClick={() => save(mine.filter((x) => x.id !== n.id))}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="notice" role="status">Saved on this device only for now. Students will not see announcements until the backend is connected.</p>
    </section>
  );
}
