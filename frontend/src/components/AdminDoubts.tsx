"use client";

import { useCallback, useEffect, useState } from "react";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import { getAccessToken } from "@/lib/apiAuth";
import { subjectById } from "@/data/content";

type Row = {
  id: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  status: "open" | "pending" | "answered" | "closed" | "resolved" | "discarded";
  answer: string | null;
  createdAt: number;
  student: { name: string | null; email: string | null };
};

/* Admin screen: every student's doubts, open ones first, with a box to answer. Works with the admin key (cookie) or with a
   profile whose role is admin (Supabase sign-in). The server checks both; this screen only draws the list. */
export default function AdminDoubts() {
  const session = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");

  const call = useCallback(async (init?: { method: string; body: unknown }) => {
    const token = await getAccessToken();
    const res = await fetch("/api/admin/doubts", {
      method: init?.method ?? "GET",
      cache: "no-store",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init ? { "Content-Type": "application/json" } : {}) },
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
    if (session.admin) void load();
  }, [session.admin, load]);

  async function send(id: string) {
    const answer = (draft[id] ?? "").trim();
    if (!answer) return;
    setBusy(id);
    try {
      await call({ method: "PATCH", body: { id, answer } });
      setDraft((d) => ({ ...d, [id]: "" }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the answer.");
    } finally {
      setBusy("");
    }
  }

  if (!session.admin) {
    return (
      <div className="card">
        <h2>Admin only</h2>
        <p className="muted">Sign in with the admin key to open this screen.</p>
      </div>
    );
  }

  const open = (rows ?? []).filter((r) => r.status === "open" || r.status === "pending").length;

  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>Admin: doubts</h1>
        <p style={{ margin: 0 }}>{rows === null ? "Loading" : `${open} open, ${(rows?.length ?? 0) - open} answered`}</p>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {rows && rows.length === 0 && !error && <div className="card"><p className="muted" style={{ margin: 0 }}>No doubts yet.</p></div>}
      <ul className="stack" style={{ gap: "0.8rem", listStyle: "none", padding: 0 }}>
        {(rows ?? []).map((r) => (
          <li key={r.id} className="card">
            <p className="label">
              {r.student.name || r.student.email || "Student"} · Class {r.classLevel} · {subjectById(r.subjectId)?.name ?? r.subjectId} · {r.status}
            </p>
            <p style={{ whiteSpace: "pre-wrap" }}>{r.text}</p>
            {r.answer && <p className="notice" style={{ whiteSpace: "pre-wrap" }}><strong>Answer:</strong> {r.answer}</p>}
            <label className="sr-only" htmlFor={`a-${r.id}`}>Your answer</label>
            <textarea id={`a-${r.id}`} className="textarea" rows={3} maxLength={4000} placeholder={r.answer ? "Write a new answer" : "Write the answer"} value={draft[r.id] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))} />
            <button type="button" className="btn btn-primary" style={{ marginTop: "0.5rem" }} disabled={busy === r.id || !(draft[r.id] ?? "").trim()} onClick={() => send(r.id)}>
              {r.answer ? "Update answer" : "Send answer"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
