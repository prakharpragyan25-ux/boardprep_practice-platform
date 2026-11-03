"use client";

import { useEffect, useRef, useState } from "react";
import { chapterName, subjectById } from "@/data/content";
import { checkAnswer, dayNumber, todaysQuestion } from "@/lib/qotd";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder";

type Saved = { answer: string; ok: boolean };

/* The title is real text, so every letter (including the Q) is always correct and readable. */
function Title() {
  let n = 0;
  return (
    <span className="ribbon-title" aria-hidden="true">
      {"Question of the day".split(" ").map((word, w) => (
        <span className="ribbon-word" key={w}>
          {word.split("").map((ch, k) => (
            <span
              key={k}
              className={`ribbon-letter${w === 0 && k === 0 ? " big" : ""}`}
              style={{ "--i": n++ } as React.CSSProperties}
            >
              {ch}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/*
 * One ribbon with an animated title on the left and the class, subject and chapter as small chips
 * that rise in one by one, with a slow shine and a turning gem. The ribbon is a full rounded band, so nothing is cut
 * off at the screen edge. The Answer button opens a small box with the question, a text box for
 * the answer, and a simulated check. Nothing opens on hover, so it works the same on a phone.
 */
export default function QuestionRibbon({ userId, classLevel }: { userId: string; classLevel: 10 | 12 }) {
  const q = todaysQuestion(classLevel);
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState("");
  const wrap = useRef<HTMLDivElement>(null);

  const storeKey = q ? `boardprep.qotd.${userId}.${dayNumber()}.${q.id}` : "";

  useEffect(() => {
    setOpen(false);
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
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!q) {
    return (
      <div className="ribbon-wrap">
        <div className="ribbon" role="note">
          <img className="ribbon-mascot bulb" src="/mascot-idea.webp" width={263} height={520} alt="" />
          <span className="ribbon-main">
            <Title />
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
    <div ref={wrap} className={`ribbon-wrap ${open ? "open" : ""}`}>
      <div className="ribbon" role="group" aria-label={`Question of the day, ${subject}, ${chapter}`}>
        <img className="ribbon-mascot bulb" src="/mascot-idea.webp" width={263} height={520} alt="" />
        <span className="ribbon-main">
          <span className="ribbon-top">
            <span className="ribbon-badge">
              <i aria-hidden="true" />
              {saved ? "Done today" : "Today"}
            </span>
            <Title />
          </span>
          <span className="ribbon-meta">
            <span className="meta-chip">Class {classLevel}</span>
            <span className="meta-chip subject">{subject}</span>
            <span className="ribbon-gem" aria-hidden="true" />
            <span className="meta-chip chapter">{chapter}</span>
          </span>
        </span>
        <button
          type="button"
          className="ribbon-cta-btn"
          aria-expanded={open}
          aria-controls="qotd-box"
          aria-label={saved ? "See your answer to today's question" : "Answer today's question"}
          onClick={() => setOpen((o) => !o)}
        >
          <StarBorder as="span" className="ribbon-cta" aria-hidden="true" color="var(--cream)" trailColor="var(--yellow)" duration={4} thickness={2} radius={999} backgroundColor="var(--yellow)" textColor="var(--navy-deep)">
            {saved ? "See answer" : "Answer"}
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </StarBorder>
        </button>
      </div>
      <p className="ribbon-hint">Tap Answer to open today&apos;s question.</p>

      {open && (
        <div id="qotd-box" className="ribbon-pop" role="dialog" aria-label="Question of the day">
          <img className="pop-mascot" src="/mascot-idea-head.webp" width={263} height={244} alt="" />
          <p className="pop-chip">
            {subject}
            <span aria-hidden="true"> / </span>
            {chapter}
          </p>
          <p className="pop-q">{q.text}</p>

          <form onSubmit={submit} noValidate>
            <label className="field" style={{ marginBottom: "0.7rem" }}>
              <span className="sr-only">Your answer</span>
              <textarea
                className="textarea pop-input"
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
              <p className="error" role="alert" style={{ margin: "0 0 0.6rem" }}>
                {error}
              </p>
            )}

            {saved === null ? (
              <button className="pop-btn" type="submit">
                Check answer
              </button>
            ) : (
              <div role="status" className={`pop-result ${saved.ok ? "good" : "try"}`}>
                <p className="pop-verdict">
                  {saved.ok ? "Good answer. You covered the key ideas." : "Not there yet. Compare with the sample answer."}
                </p>
                <p style={{ margin: "0 0 0.7rem" }}>
                  <strong>Sample answer:</strong> {q.sampleAnswer}
                </p>
                <button className="pop-btn ghost" type="button" onClick={retry}>
                  Try again
                </button>
              </div>
            )}
          </form>

          <p className="pop-note">Simulated check. It looks for key ideas and is not real assessment.</p>
          <p className="pop-touch">Tap outside this box, or press Escape, to close it.</p>
        </div>
      )}
    </div>
  );
}
