"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import { getAccessToken } from "@/lib/apiAuth";
import { subjectById } from "@/data/content";

type Row = {
  id: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  status: "open" | "pending" | "answered" | "resolved" | "discarded";
  answer: string | null;
  createdAt: number;
  student: { name: string | null; email: string | null };
};

/* Admin screen: student doubts, open ones first, with controls to answer/resolve and discard.
   Works with the admin key (cookie), 009 admin account, or admin profile. */
export default function AdminDoubts() {
  const session = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [discardReason, setDiscardReason] = useState<Record<string, string>>({});
  const [discardingId, setDiscardingId] = useState<string | null>(null);
  const [busy, setBusy] = useState("");

  const call = useCallback(async (init?: { method: string; body: unknown }) => {
    const token = await getAccessToken();
    const res = await fetch("/api/admin/doubts", {
      method: init?.method ?? "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init ? { "Content-Type": "application/json" } : {}),
      },
      body: init ? JSON.stringify(init.body) : undefined,
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
    if (!res.ok) throw new Error(json.error ?? "Request failed.");
    return json;
  }, []);

  const load = useCallback(async () => {
    try {
      const json = (await call()) as { doubts: Row[] };
      setRows(json.doubts);
      setError("");
    } catch (e) {
      setRows([]);
      setError(e instanceof Error ? e.message : "Could not load doubts.");
    }
  }, [call]);

  useEffect(() => {
    if (session.admin || session.role === "admin") void load();
  }, [session.admin, session.role, load]);

  async function send(id: string) {
    const answer = (draft[id] ?? "").trim();
    if (!answer) return;
    setBusy(id);
    try {
      await call({ method: "PATCH", body: { id, answer, action: "resolve", status: "resolved" } });
      setDraft((d) => ({ ...d, [id]: "" }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the answer.");
    } finally {
      setBusy("");
    }
  }

  async function handleDiscard(id: string) {
    setBusy(id);
    try {
      const reason = (discardReason[id] ?? "").trim() || "Discarded as spam or invalid question";
      await call({ method: "PATCH", body: { id, action: "discard", status: "discarded", reason } });
      setDiscardingId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not discard the doubt.");
    } finally {
      setBusy("");
    }
  }

  if (!session.admin && session.role !== "admin") {
    return (
      <div className="card">
        <h2>Admin only</h2>
        <p className="muted">Sign in with an admin account or admin key to open this screen.</p>
        <div style={{ marginTop: "1rem" }}>
          <Link href="/student/dashboard" className="btn btn-primary" style={{ textDecoration: "none" }}>
            Go to Student Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const openCount = (rows ?? []).filter((r) => r.status === "open" || r.status === "pending").length;
  const resolvedCount = (rows ?? []).filter((r) => r.status === "resolved" || r.status === "answered").length;
  const discardedCount = (rows ?? []).filter((r) => r.status === "discarded").length;

  return (
    <div className="stack" style={{ maxWidth: 840, margin: "0 auto", width: "100%" }}>
      {/* Navigation & Header */}
      <div className="card tinted a-blue" style={{ padding: "1.2rem 1.5rem", marginBottom: "0.5rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <h1 style={{ fontSize: "1.8rem", margin: "0 0 0.3rem" }}>Admin: Doubts Management</h1>
            <p style={{ margin: 0, color: "var(--ink-muted)", fontSize: "0.95rem" }}>
              {rows === null ? "Loading..." : `${openCount} pending · ${resolvedCount} resolved · ${discardedCount} discarded`}
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <Link
              href="/student/dashboard"
              className="btn btn-secondary"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
            >
              ← Go to Student Dashboard
            </Link>
            <Link
              href="/teacher/dashboard"
              className="btn btn-ghost"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
            >
              Teacher Dashboard →
            </Link>
          </div>
        </div>
      </div>

      {error && <p className="notice" role="alert">{error}</p>}
      {rows && rows.length === 0 && !error && (
        <div className="card" style={{ textAlign: "center", padding: "2rem" }}>
          <p className="muted" style={{ margin: 0 }}>No doubts recorded yet.</p>
        </div>
      )}

      <ul className="stack" style={{ gap: "1rem", listStyle: "none", padding: 0 }}>
        {(rows ?? []).map((r) => {
          const isDone = r.status === "resolved" || r.status === "answered";
          const isDiscarded = r.status === "discarded";

          return (
            <li key={r.id} className="card" style={{ borderLeft: isDone ? "4px solid var(--emerald)" : isDiscarded ? "4px solid var(--ink-muted)" : "4px solid var(--orange)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <p className="label" style={{ margin: 0 }}>
                  <strong>{r.student.name || r.student.email || "Student"}</strong> · Class {r.classLevel} · {subjectById(r.subjectId)?.name ?? r.subjectId}
                </p>
                <span
                  className={`badge ${isDone ? "badge-answered" : isDiscarded ? "badge-discarded" : "badge-open"}`}
                  style={{ textTransform: "capitalize" }}
                >
                  {isDone ? "Resolved" : isDiscarded ? "Discarded" : "Pending"}
                </span>
              </div>

              <p style={{ whiteSpace: "pre-wrap", fontSize: "1rem", lineHeight: 1.5, margin: "0.5rem 0" }}>{r.text}</p>

              {r.answer && (
                <div className="notice" style={{ whiteSpace: "pre-wrap", margin: "0.6rem 0", background: isDiscarded ? "var(--surface-sunken)" : undefined }}>
                  <strong>{isDiscarded ? "Discard Reason:" : "Teacher Answer:"}</strong> {r.answer}
                </div>
              )}

              {!isDiscarded && (
                <div style={{ marginTop: "0.8rem" }}>
                  <label className="sr-only" htmlFor={`a-${r.id}`}>Your answer</label>
                  <textarea
                    id={`a-${r.id}`}
                    className="textarea"
                    rows={3}
                    maxLength={4000}
                    placeholder={r.answer ? "Write a revised answer..." : "Write a clear, helpful explanation..."}
                    value={draft[r.id] ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                  />

                  {discardingId === r.id ? (
                    <div style={{ marginTop: "0.6rem", padding: "0.6rem", background: "var(--surface-sunken)", borderRadius: "8px" }}>
                      <input
                        type="text"
                        className="input"
                        placeholder="Reason for discarding (e.g. Spam, Inappropriate, Duplicate)..."
                        value={discardReason[r.id] ?? ""}
                        onChange={(e) => setDiscardReason((dr) => ({ ...dr, [r.id]: e.target.value }))}
                        style={{ width: "100%", marginBottom: "0.5rem" }}
                      />
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          type="button"
                          className="btn btn-ghost small"
                          onClick={() => setDiscardingId(null)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger small"
                          disabled={busy === r.id}
                          onClick={() => handleDiscard(r.id)}
                        >
                          {busy === r.id ? "Discarding..." : "Confirm Discard"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem", flexWrap: "wrap", gap: "0.5rem" }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy === r.id || !(draft[r.id] ?? "").trim()}
                        onClick={() => send(r.id)}
                      >
                        {busy === r.id ? "Saving..." : r.answer ? "Update & Resolve" : "Answer & Resolve"}
                      </button>

                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ color: "var(--orange)", fontSize: "0.85rem" }}
                        disabled={busy === r.id}
                        onClick={() => setDiscardingId(r.id)}
                      >
                        Discard / Dismiss
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
