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
 * One ribbon with an animated doodle title on the left and the subject and chapter gliding
 * across the track beside it, forever. The ribbon is a full rounded band, so nothing is cut
 * off at the screen edge. Hover or tap it to open a small box with the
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
    const onDown = (e: PointerEvent) => {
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
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  if (!q) {
    return (
      <div className="ribbon-wrap">
        <div className="ribbon" role="note">
          <img className="ribbon-mascot bulb" src="/qotd-bulb.webp" width={155} height={200} alt="" />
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
    <div
      ref={wrap}
      className={`ribbon-wrap ${open ? "open" : ""}`}
      onMouseEnter={() => {
        clearTimeout(closeTimer.current);
        setOpen(true);
      }}
      onMouseLeave={() => {
        if (!pinned) closeTimer.current = setTimeout(() => setOpen(false), 120);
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
        <img className="ribbon-mascot bulb" src="/qotd-bulb.webp" width={155} height={200} alt="" />
        <span className="ribbon-main">
          <span className="ribbon-top">
            <span className="ribbon-badge">
              <i aria-hidden="true" />
              {saved ? "Done today" : "Today"}
            </span>
            <Title />
          </span>
          <span className="ribbon-track">
            <span className="ribbon-move">
              <span>{subject}</span>
              <span className="ribbon-gem" aria-hidden="true" />
              <span className="ribbon-chapter">{chapter}</span>
            </span>
          </span>
        </span>
        <img className="ribbon-mascot pencil" src="/qotd-pencil.webp" width={67} height={200} alt="" />
        <img className="ribbon-mascot ball" src="/qotd-ball.webp" width={122} height={172} alt="" />
        <StarBorder as="span" className="ribbon-cta" aria-hidden="true" color="var(--cream)" trailColor="var(--yellow)" duration={4} thickness={2} radius={999} backgroundColor="var(--yellow)" textColor="var(--navy-deep)">
          {saved ? "See answer" : "Answer"}
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </StarBorder>
      </button>
      <p className="ribbon-hint">Hover or tap the ribbon to answer today&apos;s question.</p>

      {open && (
        <div
          id="qotd-box"
          className="ribbon-pop"
          role="dialog"
          aria-label="Question of the day"
          onFocus={() => setPinned(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPinned(false);
          }}
        >
          <img className="pop-mascot" src="/qotd-ball.webp" width={122} height={172} alt="" />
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
          <p className="pop-touch">Tap outside this box to close it.</p>
        </div>
      )}
    </div>
  );
}
