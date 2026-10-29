"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import QuestionOfTheDay from "@/components/QuestionOfTheDay";
import { loadAttempts } from "@/lib/store";
import { REVISION_THRESHOLD } from "@/lib/scoring";
import { chapterName, testById, tests } from "@/data/content";
import type { Attempt } from "@/lib/types";

const barClass = (pct: number) => (pct >= 75 ? "" : pct >= REVISION_THRESHOLD ? "blue" : "copper");

export default function StudentDashboard() {
  const session = useSession();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    setAttempts(loadAttempts(session.userId));
  }, [session.userId]);

  const topics = useMemo(() => {
    const totals = new Map<string, { earned: number; total: number }>();
    (attempts ?? []).forEach((a) =>
      a.result.topics.forEach((t) => {
        const row = totals.get(t.chapterId) ?? { earned: 0, total: 0 };
        row.earned += t.earned;
        row.total += t.total;
        totals.set(t.chapterId, row);
      }),
    );
    return [...totals.entries()]
      .map(([chapterId, v]) => ({
        chapterId,
        name: chapterName(chapterId),
        percentage: v.total === 0 ? 0 : Math.round((v.earned / v.total) * 100),
      }))
      .sort((a, b) => a.percentage - b.percentage);
  }, [attempts]);

  const weak = topics.filter((t) => t.percentage < REVISION_THRESHOLD);
  const firstTest = tests[0];

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: "1.9rem" }}>Hello, {session.displayName}</h1>
        <p>Pick up where you left off, or start something new.</p>
      </div>

      <div className="card row-between">
        <div>
          <p className="label">Start here</p>
          <h3 style={{ marginBottom: 0 }}>{firstTest.title}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {firstTest.questionIds.length} questions, {firstTest.durationMinutes} minutes
          </p>
        </div>
        <Link href={`/student/tests/${firstTest.id}`} className="btn btn-primary">
          Start test
        </Link>
      </div>

      <div className="grid2">
        <QuestionOfTheDay />

        <div className="card">
          <p className="label">Recommended revision</p>
          {attempts === null ? (
            <div className="skeleton" style={{ height: 70 }} />
          ) : weak.length === 0 ? (
            <p className="muted">
              {attempts.length === 0
                ? "Take a test and your weak topics will show up here."
                : "No weak topics right now. Keep practising."}
            </p>
          ) : (
            <ul>
              {weak.slice(0, 4).map((t) => (
                <li key={t.chapterId} className="list-row">
                  <span>{t.name}</span>
                  <span style={{ color: "var(--copper)" }}>{t.percentage} percent</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <p className="label">Topic performance</p>
        {attempts === null ? (
          <div className="skeleton" style={{ height: 90 }} />
        ) : topics.length === 0 ? (
          <p className="muted">No results yet. Your topic scores appear after your first test.</p>
        ) : (
          <ul className="stack" style={{ gap: "0.75rem" }}>
            {topics.map((t) => (
              <li key={t.chapterId}>
                <div className="row-between" style={{ fontSize: "0.9rem" }}>
                  <span>{t.name}</span>
                  <span>{t.percentage} percent</span>
                </div>
                <div className={`bar ${barClass(t.percentage)}`} style={{ marginTop: 4 }}>
                  <div style={{ width: `${t.percentage}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <p className="label">Recent activity</p>
        {attempts === null ? (
          <div className="skeleton" style={{ height: 70 }} />
        ) : attempts.length === 0 ? (
          <p className="muted">Nothing yet. Your test attempts will be listed here.</p>
        ) : (
          <ul>
            {attempts.slice(0, 5).map((a) => (
              <li key={a.id} className="list-row">
                <Link href={`/student/results/${a.id}`}>{testById(a.testId)?.title ?? a.testId}</Link>
                <span className="muted">
                  {a.result.earned} of {a.result.total}, {new Date(a.submittedAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
