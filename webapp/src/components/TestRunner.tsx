"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/session";
import { questionById, subjectById, testMarks } from "@/data/content";
import { scoreAttempt } from "@/lib/scoring";
import { saveAttempt } from "@/lib/store";
import { clearProgress, loadProgress, saveProgress } from "@/lib/progress";
import { getLocalCustomMockById, submitMockTest } from "@/lib/mocks";
import type { Question, Test } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

export default function TestRunner({ test }: { test: Test }) {
  const router = useRouter();
  const session = useSession();
  const localCustom = getLocalCustomMockById(test.id);
  const qs =
    test.questions && test.questions.length > 0
      ? test.questions
      : localCustom?.fullQuestions ??
        test.questionIds.map(questionById).filter((q): q is Question => Boolean(q));

  const [phase, setPhase] = useState<"intro" | "running">("intro");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [review, setReview] = useState<Set<string>>(new Set());
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const done = useRef(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    const saved = loadProgress(session.userId);
    if (saved && saved.testId === test.id && saved.endsAt > Date.now()) {
      setAnswers(saved.answers);
      setReview(new Set(saved.review));
      setIndex(Math.max(0, Math.min(saved.index, Math.max(0, qs.length - 1))));
      setEndsAt(saved.endsAt);
      setNow(Date.now());
      setPhase("running");
    } else {
      setPhase("intro");
    }
  }, [session.userId, test.id, qs.length]);

  const submit = useCallback(async () => {
    if (done.current || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const attempt = await submitMockTest(test.id, answersRef.current);
      done.current = true;
      saveAttempt(session.userId, {
        ...attempt,
        testTitle: attempt.testTitle ?? test.title,
        classLevel: attempt.classLevel ?? test.classLevel,
      });
      clearProgress(session.userId);
      router.replace(`/student/results/${attempt.id}`);
    } catch (err: any) {
      console.error("Submission failed:", err);
      setSubmitting(false);
      setSubmitError(err.message || "Failed to submit test to the server.");
    }
  }, [router, session.userId, test.id, test.title, test.classLevel, submitting]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "running" && endsAt > 0 && now >= endsAt) submit();
  }, [phase, endsAt, now, submit]);

  useEffect(() => {
    if (phase !== "running" || done.current || endsAt === 0) return;
    saveProgress(session.userId, { testId: test.id, answers, review: [...review], index, endsAt });
  }, [phase, answers, review, index, endsAt, session.userId, test.id]);

  function start() {
    setEndsAt(Date.now() + test.durationMinutes * 60_000);
    setNow(Date.now());
    setPhase("running");
  }

  const subject = test.subjectName ?? subjectById(test.subjectId)?.name;
  const mcqCount = qs.filter((q) => q.type === "mcq").length;
  const subjCount = qs.filter((q) => q.type === "short-answer").length;

  if (phase === "intro") {
    return (
      <div className="card" style={{ maxWidth: 560 }}>
        <p className="label">
          Class {test.classLevel} (All sections), {subject}
        </p>
        <h1 style={{ fontSize: "1.8rem" }}>{test.title}</h1>
        <ul style={{ margin: "1rem 0" }}>
          <li>
            {qs.length} {qs.length === 1 ? "question" : "questions"}
            {mcqCount > 0 && subjCount > 0
              ? ` (${mcqCount} MCQ, ${subjCount} Subjective)`
              : subjCount > 0
              ? ` (${subjCount} Subjective)`
              : ` (${mcqCount} MCQ)`}
          </li>
          <li>{test.totalMarks ?? testMarks(test)} marks total</li>
          <li>{test.durationMinutes} minutes timer</li>
          {subjCount > 0 && (
            <li>Subjective answers are analyzed by AI and awarded marks based on accuracy</li>
          )}
        </ul>
        <button className="btn btn-primary" onClick={start}>
          Start test
        </button>
      </div>
    );
  }

  const q = qs[index];
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));

  return (
    <div className="stack">
      {submitError && (
        <div className="card" style={{ borderColor: "var(--copper)", background: "rgba(239, 68, 68, 0.05)" }}>
          <strong style={{ color: "var(--copper)" }}>Submission Error:</strong>
          <p style={{ margin: "0.25rem 0 0.5rem" }}>{submitError}</p>
          <div className="row" style={{ gap: "0.5rem" }}>
            <button className="btn btn-primary" onClick={submit} disabled={submitting}>
              {submitting ? "Retrying..." : "Retry Submission"}
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => {
                const scoringQs = localCustom?.fullQuestions ?? qs;
                const result = scoreAttempt(scoringQs, answersRef.current);
                const id = `a${Date.now()}`;
                saveAttempt(session.userId, {
                  id,
                  testId: test.id,
                  testTitle: test.title,
                  classLevel: test.classLevel,
                  answers: answersRef.current,
                  result,
                  submittedAt: new Date().toISOString(),
                });
                clearProgress(session.userId);
                router.replace(`/student/results/${id}`);
              }}
            >
              Evaluate &amp; save locally
            </button>
          </div>
        </div>
      )}

      <div className="row-between card" style={{ padding: "0.75rem 1rem" }}>
        <span>
          Question {index + 1} of {qs.length}
        </span>
        <strong>{clock(remaining)}</strong>
      </div>

      {q && (
        <div className="card">
          <div className="row-between" style={{ marginBottom: "0.5rem", fontSize: "0.85rem" }}>
            <span className="muted">
              {q.type === "short-answer" ? "Subjective Question (AI Evaluated)" : "Multiple Choice (MCQ)"}
            </span>
            <strong>
              {q.marks} {q.marks === 1 ? "mark" : "marks"}
            </strong>
          </div>
          <p style={{ fontSize: "1.1rem", fontWeight: 500 }}>{q.text}</p>
          {q.type === "mcq" && q.options && q.options.length > 0 && (
            <div className="stack" style={{ gap: "0.5rem", marginTop: "1rem" }}>
              {q.options.map((opt: string, optIdx: number) => (
                <label key={optIdx} className="row" style={{ gap: "0.5rem", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name={`q-${q.id}`}
                    checked={answers[q.id] === String(optIdx) || answers[q.id] === opt}
                    onChange={() => setAnswers({ ...answers, [q.id]: String(optIdx) })}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          )}
          {q.type === "short-answer" && (
            <div style={{ marginTop: "1rem" }}>
              <textarea
                className="input"
                rows={4}
                style={{ width: "100%" }}
                placeholder="Type your subjective answer here..."
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
              />
              <small className="muted" style={{ display: "block", marginTop: "0.35rem" }}>
                AI will analyze how much of your answer is correct compared to the teacher&apos;s answer and award marks out of {q.marks}.
              </small>
            </div>
          )}
        </div>
      )}

      <div className="row-between">
        <button
          className="btn btn-ghost"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          Previous
        </button>
        {index < qs.length - 1 ? (
          <button
            className="btn btn-primary"
            onClick={() => setIndex((i) => Math.min(qs.length - 1, i + 1))}
          >
            Next
          </button>
        ) : (
          <button
            className="btn btn-primary"
            disabled={submitting}
            onClick={() => setConfirming(true)}
          >
            {submitting ? "Evaluating & Submitting..." : "Submit test"}
          </button>
        )}
      </div>

      {confirming && (
        <div className="modal-wrap" role="dialog" aria-modal="true">
          <div className="card" style={{ maxWidth: 440 }}>
            <h2>Submit this test?</h2>
            <p className="muted">
              You have answered {Object.values(answers).filter((v) => v && v.trim() !== "").length} of {qs.length} questions.
            </p>
            <div className="row" style={{ gap: "0.5rem", marginTop: "1rem" }}>
              <button className="btn btn-primary" onClick={submit} disabled={submitting}>
                {submitting ? "Evaluating with AI..." : "Yes, submit"}
              </button>
              <button className="btn btn-ghost" onClick={() => setConfirming(false)} disabled={submitting}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}