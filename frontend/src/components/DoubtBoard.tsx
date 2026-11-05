"use client";

import { useEffect, useState } from "react";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import ClassNote from "@/components/ClassNote";
import { useClassLevel } from "@/lib/useClassLevel";
import { subjectById, subjects } from "@/data/content";
import { addDoubt, DOUBT_MAX, DOUBT_MIN, loadCachedDoubts, loadDoubts, removeDoubt, type Doubt } from "@/lib/doubts";

export default function DoubtBoard() {
  const session = useSession();
  const [classLevel] = useClassLevel();
  const options = subjects.filter((s) => s.classLevel === classLevel);

  const [subjectId, setSubjectId] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [list, setList] = useState<Doubt[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setList(loadCachedDoubts(session.userId)); // instant paint from this device
    loadDoubts(session.userId)
      .then((l) => !cancelled && setList(l))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Could not load your doubts."));
    return () => {
      cancelled = true;
    };
  }, [session.userId]);

  const subject = options.find((s) => s.id === subjectId)?.id ?? options[0]?.id ?? "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!subject) {
      setError("There are no subjects for this class yet.");
      return;
    }
    if (text.trim().length < DOUBT_MIN) {
      setError(`Write at least ${DOUBT_MIN} characters so a teacher can understand your doubt.`);
      return;
    }
    setBusy(true);
    try {
      setList(await addDoubt(session.userId, { classLevel, subjectId: subject, text }));
      setText("");
      setError("");
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your doubt.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      setList(await removeDoubt(session.userId, id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that doubt.");
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>Doubts</h1>
        <p style={{ margin: 0 }}>Stuck on something? Write it down here. A teacher can answer your doubts, and the answer shows up under the doubt here. If you are offline or in demo mode, doubts stay on this device.</p>
        <ClassNote classLevel={classLevel} />
      </div>

      <form className="card" onSubmit={submit} noValidate>
        <label className="field">
          <span>Subject</span>
          <select className="select" value={subject} onChange={(e) => setSubjectId(e.target.value)} disabled={options.length === 0}>
            {options.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Your doubt</span>
          <textarea
            className="textarea"
            value={text}
            maxLength={DOUBT_MAX}
            placeholder="Write the question or the step you did not understand"
            onChange={(e) => {
              setText(e.target.value);
              setError("");
              setSaved(false);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "doubt-error" : undefined}
          />
          <small className="muted">
            {text.length} / {DOUBT_MAX}
          </small>
        </label>
        {error && (
          <p id="doubt-error" className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row-between">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Save my doubt
          </button>
          <span role="status" className="muted">
            {saved ? "Saved. It is listed below." : ""}
          </span>
        </div>
      </form>

      <section aria-labelledby="doubt-list-title">
        <h2 id="doubt-list-title">My doubts</h2>
        {list === null ? (
          <div className="skeleton" style={{ height: 90 }} aria-busy="true" />
        ) : list.length === 0 ? (
          <p className="muted">No doubts yet. When you save one, it shows here.</p>
        ) : (
          <ul className="doubt-list">
            {list.map((d) => (
              <li key={d.id} className="card doubt-item">
                <div className="doubt-meta">
                  <span className="chip">{subjectById(d.subjectId)?.name ?? "Subject"}</span>
                  <span className="muted">{new Date(d.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</span>
                </div>
                <p className="doubt-text">{d.text}</p>
                {d.status === "answered" && d.answer && (
                  <div className="notice" role="note">
                    <strong>Teacher's answer:</strong> <span style={{ whiteSpace: "pre-wrap" }}>{d.answer}</span>
                  </div>
                )}
                <div className="row-between">
                  <span className="doubt-status">{d.status === "answered" ? "Answered" : "Open, waiting for a teacher"}</span>
                  <button type="button" className="btn btn-ghost small" onClick={() => remove(d.id)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
