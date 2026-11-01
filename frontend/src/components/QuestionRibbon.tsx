"use client";

import { useEffect, useRef, useState } from "react";
import { chapterName, subjectById } from "@/data/content";
import { checkAnswer, dayNumber, todaysQuestion } from "@/lib/qotd";

type Saved = { answer: string; ok: boolean };

/*
 * One golden ribbon that glides left to right and back again, forever.
 * It names only the subject and chapter. Hover or tap it to open a small box with the
 * question, a text box for the answer, and a simulated check.
 */
export default function QuestionRibbon({ userId, classLevel }: { userId: string; classLevel: 10 | 12 }) {
  const q = todaysQuestion(classLevel);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [answer, setAnswer] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const storeKey = q ? `boardprep.qotd.${userId}.${dayNumber()}.${q.id}` : "";

  useEffect(() => {
    setOpen(false);
    setPinned(false);
    setError("");
    if (!storeKey) return;
    try {
      const raw = localStorage.getItem(storeKey);
      const s = raw ? (JSON.parse(raw) as Saved) : null;
      setSaved(s);
      setAnswer(s?.answer ?? "");
    } catch {
      setSaved(null);
      setAnswer("");
    }
  }, [storeKey]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setOpen(false);
        setPinned(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setPinned(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  if (!q) {
    return (
      <div className="ribbon-wrap">
        <div className="ribbon" role="note">
          <span className="ribbon-move">
            <span className="ribbon-label">Question of the day</span>
            <span>Class {classLevel} questions are coming soon</span>
          </span>
        </div>
      </div>
    );
  }

  const subject = subjectById(q.subjectId)?.name ?? "";
  const chapter = chapterName(q.chapterId);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!q) return;
    if (answer.trim() === "") {
      setError("Type your answer first.");
      return;
    }
    const { ok } = checkAnswer(answer, q);
    const next = { answer, ok };
    setSaved(next);
    setError("");
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      /* not remembered, the result still shows */
    }
  }

  function retry() {
    setSaved(null);
    try {
      localStorage.removeItem(storeKey);
    } catch {
      /* nothing to clear */
    }
  }

  return (
    <div
      ref={wrap}
      className={`ribbon-wrap ${open ? "open" : ""}`}
      onMouseEnter={() => {
        clearTimeout(closeTimer.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (!pinned) closeTimer.current = setTimeout(() => setOpen(false), 250);
      }}
    >
      <button
        type="button"
        className="ribbon"
        aria-expanded={open}
        aria-controls="qotd-box"
        aria-label={`Question of the day, ${subject}, ${chapter}. Open to answer.`}
        onClick={() => {
          setOpen(true);
          setPinned(true);
        }}
      >
        <span className="ribbon-move">
          <span className="ribbon-label">Question of the day</span>
          <span>{subject}</span>
          <span aria-hidden="true">|</span>
          <span>{chapter}</span>
        </span>
      </button>
      <p className="ribbon-hint">Hover or tap the ribbon to answer today&apos;s question.</p>

      {open && (
        <div id="qotd-box" className="ribbon-pop" role="dialog" aria-label="Question of the day" onFocus={() => setPinned(true)}>
          <p className="gold-label" style={{ display: "inline-block", background: "var(--sand)", color: "var(--on-sand)" }}>
            {subject}, {chapter}
          </p>
          <p style={{ color: "var(--ink)", fontSize: "1.05rem", margin: "0.7rem 0" }}>{q.text}</p>

          <form onSubmit={submit} noValidate>
            <label className="field" style={{ marginBottom: "0.6rem" }}>
              <span className="sr-only">Your answer</span>
              <textarea
                className="textarea"
                placeholder="Write your answer here"
                value={answer}
                readOnly={saved !== null}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setError("");
                }}
                aria-invalid={error ? true : undefined}
              />
            </label>
            {error && (
              <p className="error" role="alert" style={{ margin: "0 0 0.5rem" }}>
                {error}
              </p>
            )}

            {saved === null ? (
              <button className="btn btn-primary" type="submit">
                Check answer
              </button>
            ) : (
              <div role="status">
                <p style={{ margin: "0 0 0.4rem" }}>
                  <strong style={{ color: saved.ok ? "var(--emerald)" : "var(--copper)" }}>
                    {saved.ok ? "Good answer. You covered the key ideas." : "Not there yet. Compare with the sample answer."}
                  </strong>
                </p>
                <p style={{ margin: "0 0 0.5rem" }}>
                  <strong style={{ color: "var(--ink)" }}>Sample answer:</strong> {q.sampleAnswer}
                </p>
                <button className="btn btn-ghost" type="button" onClick={retry} style={{ minHeight: 36 }}>
                  Try again
                </button>
              </div>
            )}
          </form>

          <p className="muted" style={{ margin: "0.7rem 0 0" }}>
            Simulated check. It looks for key ideas and is not real assessment.
          </p>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: 34, marginTop: "0.6rem" }}
            onClick={() => {
              setOpen(false);
              setPinned(false);
            }}
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}