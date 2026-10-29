"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/session";
import { questionById, subjectById, testMarks } from "@/data/content";
import { scoreAttempt } from "@/lib/scoring";
import { saveAttempt } from "@/lib/store";
import type { Question, Test } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

export default function TestRunner({ test }: { test: Test }) {
  const router = useRouter();
  const session = useSession();
  const qs = test.questionIds.map(questionById).filter((q): q is Question => Boolean(q));

  const [phase, setPhase] = useState<"intro" | "running">("intro");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [review, setReview] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState(test.durationMinutes * 60);
  const [confirming, setConfirming] = useState(false);
  const done = useRef(false);

  // Always the latest answers, so the timer can submit without stale data.
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const submit = useCallback(() => {
    if (done.current) return; // never create two results for one attempt
    done.current = true;
    const result = scoreAttempt(qs, answersRef.current);
    const id = `a${Date.now()}`;
    saveAttempt(session.userId, {
      id,
      testId: test.id,
      answers: answersRef.current,
      result,
      submittedAt: new Date().toISOString(),
    });
    router.replace(`/student/results/${id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, session.userId, test.id]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "running" && secondsLeft <= 0) submit();
  }, [phase, secondsLeft, submit]);

  const subject = subjectById(test.subjectId)?.name;

  if (phase === "intro") {
    return (
      <div className="card" style={{ maxWidth: 560 }}>
        <p className="label">
          Class {test.classLevel}, {subject}
        </p>
        <h1 style={{ fontSize: "1.8rem" }}>{test.title}</h1>
        <ul style={{ margin: "1rem 0" }}>
          <li className="list-row"><span>Questions</span><strong>{qs.length}</strong></li>
          <li className="list-row"><span>Total marks</span><strong>{testMarks(test)}</strong></li>
          <li className="list-row"><span>Time</span><strong>{test.durationMinutes} minutes</strong></li>
        </ul>
        <p>
          The timer starts when you press Start. You can move between questions and mark any for review. The test
          submits itself when time runs out. Short answers are checked by a simple keyword match, not real
          assessment.
        </p>
        <button className="btn btn-primary" onClick={() => setPhase("running")}>
          Start test
        </button>
      </div>
    );
  }

  const q = qs[index];
  const answeredCount = qs.filter((x) => (answers[x.id] ?? "").trim() !== "").length;
  const isAnswered = (id: string) => (answers[id] ?? "").trim() !== "";
  const setAnswer = (value: string) => setAnswers((a) => ({ ...a, [q.id]: value }));
  const toggleReview = () =>
    setReview((r) => {
      const next = new Set(r);
      next.has(q.id) ? next.delete(q.id) : next.add(q.id);
      return next;
    });

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.4rem", margin: 0 }}>{test.title}</h1>
          <span className="muted">
            Class {test.classLevel}, {testMarks(test)} marks
          </span>
        </div>
        <div className={`timer ${secondsLeft <= 60 ? "low" : ""}`} role="timer" aria-label="Time left">
          {clock(Math.max(secondsLeft, 0))}
        </div>
      </div>

      <div className="test-grid">
        <div className="card">
          <p className="muted">
            Question {index + 1} of {qs.length}, {q.marks} {q.marks === 1 ? "mark" : "marks"}
          </p>
          <p style={{ color: "var(--ink)", fontSize: "1.1rem" }}>{q.text}</p>

          {q.type === "mcq" ? (
            q.options?.map((o, i) => (
              <button
                key={o}
                type="button"
                className="option"
                aria-pressed={answers[q.id] === String(i)}
                onClick={() => setAnswer(String(i))}
              >
                <span>{String.fromCharCode(65 + i)}.</span>
                <span>{o}</span>
                {answers[q.id] === String(i) && <strong style={{ marginLeft: "auto" }}>Selected</strong>}
              </button>
            ))
          ) : (
            <label className="field">
              <span className="sr-only">Your answer</span>
              <textarea
                className="textarea"
                placeholder="Type your answer"
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswer(e.target.value)}
              />
              <span className="muted" style={{ marginTop: "0.3rem" }}>
                Simulated check. This is a keyword match, not real AI assessment.
              </span>
            </label>
          )}

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "1.1rem" }}>
            <button className="btn btn-ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              Previous
            </button>
            <button className="btn btn-ghost" onClick={toggleReview} aria-pressed={review.has(q.id)}>
              {review.has(q.id) ? "Remove review mark" : "Mark for review"}
            </button>
            {index < qs.length - 1 && (
              <button className="btn btn-primary" onClick={() => setIndex(index + 1)}>
                Save and next
              </button>
            )}
          </div>
        </div>

        <div className="card">
          <p className="label">Questions</p>
          <div className="nav-grid">
            {qs.map((x, i) => (
              <button
                key={x.id}
                type="button"
                className={`qbtn ${isAnswered(x.id) ? "answered" : ""} ${review.has(x.id) ? "review" : ""} ${i === index ? "current" : ""}`}
                aria-label={`Question ${i + 1}, ${isAnswered(x.id) ? "answered" : "not answered"}${review.has(x.id) ? ", marked for review" : ""}${i === index ? ", current" : ""}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => setIndex(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="muted" style={{ marginTop: "0.9rem" }}>
            Answered {answeredCount} of {qs.length}. Marked for review {review.size}. Green is answered, blue ring
            is the current question, copper with R is marked for review.
          </p>
          <button className="btn btn-primary" style={{ width: "100%", marginTop: "0.6rem" }} onClick={() => setConfirming(true)}>
            Submit test
          </button>
        </div>
      </div>

      {confirming && (
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-labelledby="submit-title">
          <div className="card modal">
            <h2 id="submit-title">Submit this test?</h2>
            <p>
              You answered {answeredCount} of {qs.length} questions.
              {qs.length - answeredCount > 0 && ` ${qs.length - answeredCount} will count as unanswered.`} You cannot
              change answers after submitting.
            </p>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button className="btn btn-ghost" onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button className="btn btn-primary" onClick={submit}>
                Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
