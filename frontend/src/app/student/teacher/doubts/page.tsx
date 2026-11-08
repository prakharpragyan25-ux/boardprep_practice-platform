"use client";

import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import CardDoodle from "@/components/CardDoodle";
import { subjectById } from "@/data/content";
import { fetchTeacherDoubts, submitDoubtAnswer, discardTeacherDoubt, type Doubt } from "@/lib/doubts";
import { matchClass, scopeText, useClassChoice } from "@/components/teacher/teacher";

function formatTimeAgo(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

export default function DoubtsPage() {
  const { sel } = useClassChoice();
  const [list, setList] = useState<Doubt[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState("");
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState("");
  const [discardingId, setDiscardingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchTeacherDoubts({ activeOnly: true });
      setList(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load doubts from the database.");
      setList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAnswerSubmit = async (doubtId: string) => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSubmitting(doubtId);
    setError("");
    try {
      await submitDoubtAnswer(doubtId, trimmed, "resolved");
      // Optimistic update: immediately remove resolved doubt from the teacher's active queue
      setList((cur) => (cur ? cur.filter((d) => d.id !== doubtId) : []));
      setOpenId("");
      setDraft("");
      setNotice("Answer submitted! The doubt has been resolved and sent to the student.");
      setTimeout(() => setNotice(""), 4500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit answer. Please try again.");
    } finally {
      setSubmitting("");
    }
  };

  const handleDiscard = async (doubtId: string) => {
    const confirmed = window.confirm("Discard this doubt? It will be marked as discarded and removed from your queue.");
    if (!confirmed) return;

    setDiscardingId(doubtId);
    setError("");
    try {
      await discardTeacherDoubt(doubtId);
      // Optimistic update: immediately remove discarded doubt from the teacher's active queue
      setList((cur) => (cur ? cur.filter((d) => d.id !== doubtId) : []));
      if (openId === doubtId) {
        setOpenId("");
        setDraft("");
      }
      setNotice("Doubt discarded.");
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to discard doubt. Please try again.");
    } finally {
      setDiscardingId("");
    }
  };

  const filtered = (list ?? []).filter((d) => matchClass(sel, d.classLevel, d.student?.section));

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
            Active doubts from {scopeText(sel)}, oldest first so no student waits too long.
          </p>
        </div>
      </div>

      {notice && (
        <p className="notice" role="status" style={{ background: "color-mix(in srgb, var(--sage) 20%, transparent)", borderColor: "var(--sage)", color: "var(--ink)" }}>
          {notice}
        </p>
      )}

      {error && (
        <div className="notice" role="alert" style={{ background: "color-mix(in srgb, #e5534b 16%, transparent)", borderColor: "#e5534b", color: "#ff8b8b" }}>
          <span>{error}</span>
          <button type="button" className="btn btn-ghost" style={{ marginLeft: "1rem", padding: "2px 10px" }} onClick={load}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ padding: "2rem", textAlign: "center", color: "var(--ink-muted)" }}>
          Loading active student doubts from database...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "var(--ink-muted)" }}>
          <p style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--ink)" }}>
            All caught up!
          </p>
          <p style={{ margin: "0.3rem 0 0", fontSize: "0.88rem" }}>
            No unresolved doubts waiting in {scopeText(sel)}.
          </p>
        </div>
      ) : (
        <ul className="tch-list">
          {filtered.map((d) => {
            const subj = subjectById(d.subjectId);
            const studentLabel = d.student?.name || d.student?.email || "Student";
            const classLabel = `Class ${d.classLevel}${d.student?.section ? `-${d.student.section}` : ""}`;
            const isEditing = openId === d.id;
            const isBusy = submitting === d.id || discardingId === d.id;

            return (
              <li key={d.id} className="tch-item tch-col">
                <div className="tch-item-top">
                  <span>
                    <b>{studentLabel}</b> <span className="tch-class">{classLabel}</span>
                    <span className="chip" style={{ marginLeft: "0.4rem", padding: "2px 8px", fontSize: "0.72rem" }}>
                      {subj?.name ?? d.subjectId}
                    </span>
                    <small style={{ display: "block", marginTop: "0.25rem", color: "var(--ink-muted)" }}>
                      Submitted {formatTimeAgo(d.createdAt)} ({new Date(d.createdAt).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })})
                    </small>
                  </span>
                  <span className="tch-tag open">
                    {d.status === "pending" ? "Pending" : "Open"}
                  </span>
                </div>

                <div style={{ margin: "0.6rem 0", padding: "0.75rem 1rem", borderRadius: "10px", background: "color-mix(in srgb, var(--ink) 5%, var(--surface))", border: "1px solid var(--line)" }}>
                  <p style={{ margin: 0, fontSize: "0.95rem", whiteSpace: "pre-wrap", color: "var(--ink)" }}>
                    {d.text}
                  </p>
                </div>

                {isEditing ? (
                  <div style={{ marginTop: "0.5rem" }}>
                    <label className="tch-label" htmlFor={`ans-${d.id}`}>
                      Your answer
                    </label>
                    <textarea
                      id={`ans-${d.id}`}
                      className="tch-input"
                      rows={4}
                      maxLength={4000}
                      value={draft}
                      disabled={isBusy}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write a clear, supportive answer for the student..."
                      autoFocus
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.4rem" }}>
                      <span style={{ fontSize: "0.76rem", color: "var(--ink-muted)" }}>
                        {draft.length} / 4000 characters
                      </span>
                      <span className="tch-actions" style={{ gap: "0.5rem" }}>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={isBusy}
                          onClick={() => {
                            setOpenId("");
                            setDraft("");
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={isBusy || !draft.trim()}
                          onClick={() => handleAnswerSubmit(d.id)}
                        >
                          {submitting === d.id ? "Saving..." : "Submit answer"}
                        </button>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.4rem", flexWrap: "wrap", gap: "0.5rem" }}>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}
                      disabled={isBusy}
                      onClick={() => handleDiscard(d.id)}
                      title="Discard invalid or joke doubt"
                    >
                      {discardingId === d.id ? "Discarding..." : "Discard doubt"}
                    </button>

                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isBusy}
                      onClick={() => {
                        setOpenId(d.id);
                        setDraft("");
                      }}
                    >
                      Answer doubt
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
