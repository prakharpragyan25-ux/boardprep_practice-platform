"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import ClassNote from "@/components/ClassNote";
import { useClassLevel } from "@/lib/useClassLevel";
import { subjectById, subjects } from "@/data/content";
import {
  addDoubt,
  DOUBT_MAX,
  DOUBT_MIN,
  loadCachedDoubts,
  loadDoubts,
  removeDoubt,
  type Doubt,
} from "@/lib/doubts";

export default function DoubtBoard() {
  const session = useSession();
  const [classLevel] = useClassLevel();
  const availableSubjects = subjects.filter((s) => s.classLevel === classLevel);

  const [subjectId, setSubjectId] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [list, setList] = useState<Doubt[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setList(loadCachedDoubts(session.userId));
    loadDoubts(session.userId)
      .then((data) => {
        if (!cancelled) setList(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load doubts.");
      });
    return () => {
      cancelled = true;
    };
  }, [session.userId]);

  const activeSubjectId =
    availableSubjects.find((s) => s.id === subjectId)?.id ??
    availableSubjects[0]?.id ??
    "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved(false);

    if (!activeSubjectId) {
      setError("Please select a subject for your class.");
      return;
    }

    const trimmed = text.trim();
    if (trimmed.length < DOUBT_MIN) {
      setError(`Please write at least ${DOUBT_MIN} characters so a teacher can understand your doubt.`);
      return;
    }

    if (trimmed.length > DOUBT_MAX) {
      setError(`Please keep your doubt under ${DOUBT_MAX} characters.`);
      return;
    }

    setBusy(true);
    try {
      const updated = await addDoubt(session.userId, {
        classLevel,
        subjectId: activeSubjectId,
        text: trimmed,
      });
      setList(updated);
      setText("");
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your doubt. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (busy) return;
    try {
      const updated = await removeDoubt(session.userId, id);
      setList(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that doubt.");
    }
  }

  const doubtCount = list ? list.length : 0;

  return (
    <div className="stack" style={{ maxWidth: 760, margin: "0 auto", width: "100%" }}>
      {/* Page Header */}
      <div>
        <h1 style={{ fontSize: "1.9rem", margin: "0 0 0.4rem" }}>Ask a Doubt</h1>
        <p style={{ margin: 0, color: "var(--ink-muted)", lineHeight: 1.5 }}>
          Record academic doubts, review teacher responses, or discuss concepts with your AI Tutor.
        </p>
        <ClassNote classLevel={classLevel} />
      </div>

      {/* Post a Doubt Card */}
      <form className="card doubt-form" onSubmit={handleSubmit} noValidate>
        <div className="row-between" style={{ borderBottom: "1px solid var(--line)", paddingBottom: "0.6rem" }}>
          <strong style={{ fontSize: "1.05rem" }}>Submit a New Doubt</strong>
          <span className="muted" style={{ fontSize: "0.85rem" }}>Class {classLevel}</span>
        </div>

        {/* Subject Picker */}
        <label className="field" style={{ margin: "0.2rem 0 0" }}>
          <span>Subject</span>
          <select
            className="select"
            value={activeSubjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setError("");
            }}
            disabled={availableSubjects.length === 0 || busy}
          >
            {availableSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        {/* Doubt Description */}
        <label className="field" style={{ margin: "0.2rem 0 0" }}>
          <div className="field-header">
            <span>Doubt Details</span>
            <span className="char-counter" style={{ color: text.length > DOUBT_MAX - 30 ? "var(--red, #f44336)" : undefined }}>
              {text.length} / {DOUBT_MAX}
            </span>
          </div>
          <textarea
            className="textarea"
            rows={4}
            value={text}
            maxLength={DOUBT_MAX}
            placeholder="Explain where you got stuck, write the question or problem statement, or describe what step isn't making sense..."
            onChange={(e) => {
              setText(e.target.value);
              setError("");
              setSaved(false);
            }}
            aria-invalid={error ? true : undefined}
            disabled={busy}
          />
        </label>

        {/* Error Alert */}
        {error && (
          <p className="notice" role="alert" style={{ borderColor: "var(--red, #f44336)", color: "#ff8a80", margin: "0.2rem 0" }}>
            ⚠️ {error}
          </p>
        )}

        {/* Success Alert */}
        {saved && (
          <p className="notice" role="status" style={{ borderColor: "var(--emerald)", color: "var(--emerald)", margin: "0.2rem 0" }}>
            ✓ Your doubt was saved successfully and is listed below!
          </p>
        )}

        {/* Footer Actions */}
        <div className="form-footer">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || text.trim().length === 0}
            style={{ padding: "8px 20px" }}
          >
            {busy ? "Posting..." : "Post Doubt"}
          </button>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            Min {DOUBT_MIN} characters
          </span>
        </div>
      </form>

      {/* Doubts List Section */}
      <section style={{ marginTop: "1rem" }} aria-label="Your Doubts">
        <div className="row-between" style={{ marginBottom: "0.75rem" }}>
          <h2 style={{ fontSize: "1.3rem", margin: 0 }}>
            Your Doubts ({list === null ? "..." : doubtCount})
          </h2>
          {doubtCount > 0 && (
            <span className="muted" style={{ fontSize: "0.85rem" }}>
              {list?.filter((d) => d.status === "answered").length} answered
            </span>
          )}
        </div>

        {list === null ? (
          <div className="skeleton" style={{ height: 100 }} aria-busy="true" />
        ) : list.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "2rem 1.5rem", color: "var(--ink-muted)" }}>
            <p style={{ margin: 0, fontSize: "0.95rem" }}>
              No doubts recorded yet. Post one whenever you get stuck!
            </p>
          </div>
        ) : (
          <ul className="doubt-list">
            {list.map((d) => {
              const subj = subjectById(d.subjectId);
              const isAnswered = d.status === "answered" && Boolean(d.answer);
              const formattedDate = new Date(d.createdAt).toLocaleDateString([], {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <li key={d.id} className="card doubt-card">
                  {/* Doubt Header */}
                  <div className="doubt-header-row">
                    <div className="doubt-badges">
                      <span className="chip">{subj?.name ?? "Subject"}</span>
                      <span className={`badge ${isAnswered ? "badge-answered" : "badge-open"}`}>
                        {isAnswered ? "Answered" : "Open"}
                      </span>
                    </div>
                    <span className="muted" style={{ fontSize: "0.82rem" }}>
                      {formattedDate}
                    </span>
                  </div>

                  {/* Doubt Content */}
                  <p className="doubt-body-text">
                    {d.text}
                  </p>

                  {/* Teacher's Answer Box */}
                  {isAnswered && (
                    <div className="teacher-response-box">
                      <div className="teacher-response-header">
                        <span>Teacher&apos;s Answer</span>
                        {d.answeredAt && (
                          <span className="muted" style={{ fontSize: "0.78rem" }}>
                            {new Date(d.answeredAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </div>
                      <p className="teacher-response-text">{d.answer}</p>
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="doubt-footer-row">
                    <Link
                      href={`/student/ai-chat?q=${encodeURIComponent(d.text)}`}
                      className="doubt-link-btn"
                    >
                      Discuss with AI Tutor →
                    </Link>

                    <button
                      type="button"
                      className="btn btn-ghost small"
                      onClick={() => handleDelete(d.id)}
                      title="Delete this doubt"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
