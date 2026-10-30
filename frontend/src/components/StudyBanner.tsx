"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { loadProgress, type Progress } from "@/lib/progress";
import { todaysQuestion } from "@/lib/qotd";
import { chapterName, testById } from "@/data/content";

type Weak = { chapterId: string; name: string; percentage: number };

const SLIDES = 3;
const SLIDE_MS = 6500;
const MOVE_MS = 700;

/*
 * Sliding banner at the top of the Study screen. Each slide enters from the left and
 * pushes the last one out to the right. Slide 1 is the golden question of the day.
 * It pauses while the pointer or focus is inside, and it has a pause button.
 */
export default function StudyBanner({
  userId,
  streak,
  weak,
}: {
  userId: string;
  streak: number;
  weak: Weak[];
}) {
  const q = todaysQuestion();
  const [picked, setPicked] = useState<number | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [hold, setHold] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [reduced, setReduced] = useState(false);
  const indexRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const saved = loadProgress(userId);
    setProgress(saved && saved.endsAt > Date.now() && testById(saved.testId) ? saved : null);
    return () => clearTimeout(timer.current);
  }, [userId]);

  const go = useCallback((next: number) => {
    if (next === indexRef.current) return;
    setLeaving(indexRef.current);
    indexRef.current = next;
    setIndex(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLeaving(null), MOVE_MS);
  }, []);

  const answered = picked !== null;
  useEffect(() => {
    if (reduced || hold || stopped || (index === 0 && answered)) return;
    const id = setTimeout(() => go((indexRef.current + 1) % SLIDES), SLIDE_MS);
    return () => clearTimeout(id);
  }, [index, reduced, hold, stopped, answered, go]);

  const correct = picked === q.correctOptionIndex;
  const resumeTest = progress ? testById(progress.testId) : undefined;

  const slideClass = (i: number) => `slide ${i === index ? "active" : ""} ${i === leaving ? "leaving" : ""}`;

  return (
    <section
      className="carousel"
      aria-roledescription="carousel"
      aria-label="Today"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      <div className="slides">
        <div className={`${slideClass(0)} gold`} role="group" aria-roledescription="slide" aria-label="1 of 3: question of the day" aria-hidden={index !== 0}>
          <div className="gold-text">
            <p className="gold-label">Question of the day</p>
            <h2 style={{ color: "var(--on-sand)" }}>{q.text}</h2>
            <p style={{ color: "var(--on-sand)", margin: 0 }}>
              {chapterName(q.chapterId)}, {q.marks} {q.marks === 1 ? "mark" : "marks"}. Sample question.
            </p>
            {answered && (
              <p style={{ color: "var(--on-sand)", marginTop: "0.6rem" }} role="status">
                <strong>{correct ? "Correct." : `Not quite. The answer is ${q.options?.[q.correctOptionIndex ?? 0]}.`}</strong>{" "}
                {q.explanation}
              </p>
            )}
          </div>
          <div className="gold-options">
            {q.options?.map((o, i) => {
              const state = answered ? (i === q.correctOptionIndex ? "good" : i === picked ? "bad" : "") : "";
              return (
                <button key={o} type="button" className={`opt ${state}`} disabled={answered} onClick={() => setPicked(i)}>
                  <span>{String.fromCharCode(65 + i)}.</span>
                  <span>{o}</span>
                  {answered && i === q.correctOptionIndex && <strong style={{ marginLeft: "auto" }}>Correct</strong>}
                  {answered && i === picked && i !== q.correctOptionIndex && <strong style={{ marginLeft: "auto" }}>Wrong</strong>}
                </button>
              );
            })}
          </div>
        </div>

        <div className={`${slideClass(1)} plain`} role="group" aria-roledescription="slide" aria-label="2 of 3: continue" aria-hidden={index !== 1}>
          <div>
            <p className="label">{resumeTest ? "Continue where you left off" : "Ready for a paper"}</p>
            <h2>{resumeTest ? resumeTest.title : "Take a timed mock test"}</h2>
            <p style={{ margin: 0 }}>
              {resumeTest && progress
                ? `Question ${progress.index + 1} of ${resumeTest.questionIds.length}. Your answers are saved.`
                : "Practise under exam conditions and see your topic scores afterwards."}
            </p>
          </div>
          <Link href={resumeTest ? `/student/tests/${resumeTest.id}` : "/student/mock-tests"} className="btn btn-primary">
            {resumeTest ? "Resume test" : "Browse mock tests"}
          </Link>
        </div>

        <div className={`${slideClass(2)} plain`} role="group" aria-roledescription="slide" aria-label="3 of 3: your goal" aria-hidden={index !== 2}>
          <div>
            <p className="label">{weak.length > 0 ? "Worth revising" : "Your streak"}</p>
            <h2>{weak.length > 0 ? weak[0].name : streak > 0 ? `${streak} day${streak === 1 ? "" : "s"} in a row` : "Start a streak today"}</h2>
            <p style={{ margin: 0 }}>
              {weak.length > 0
                ? `You scored ${weak[0].percentage} percent here. A short revision test is a good next step.`
                : streak > 0
                  ? "One finished test today keeps it going."
                  : "Finish one test today and your streak begins."}
            </p>
          </div>
          <Link href={weak.length > 0 ? "/student/revision-tests" : "/student/mock-tests"} className="btn btn-primary">
            {weak.length > 0 ? "Revision tests" : "Start a test"}
          </Link>
        </div>
      </div>

      <div className="dots">
        {Array.from({ length: SLIDES }, (_, i) => (
          <button key={i} type="button" className={`dot ${i === index ? "on" : ""}`} aria-label={`Show slide ${i + 1}`} aria-current={i === index ? "true" : undefined} onClick={() => go(i)} />
        ))}
        <button type="button" className="dots-pause" onClick={() => setStopped((s) => !s)} aria-pressed={stopped}>
          {stopped ? "Play" : "Pause"}
        </button>
      </div>
    </section>
  );
}