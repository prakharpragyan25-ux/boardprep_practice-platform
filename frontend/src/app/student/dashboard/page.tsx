"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import QuestionOfTheDay from "@/components/QuestionOfTheDay";
import ClassSwitch from "@/components/ClassSwitch";
import Icon, { type IconName } from "@/components/Icon";
import { useClassLevel } from "@/lib/useClassLevel";
import { loadAttempts } from "@/lib/store";
import { REVISION_THRESHOLD } from "@/lib/scoring";
import { averageOf, streakOf, xpOf } from "@/lib/stats";
import { chapterName, subjectById, testById, testMarks, tests } from "@/data/content";
import type { Attempt } from "@/lib/types";

const barClass = (pct: number) => (pct >= 75 ? "" : pct >= REVISION_THRESHOLD ? "blue" : "copper");

const offerings: { href: string; label: string; note: string; icon: IconName }[] = [
  { href: "/student/pyqs", label: "Questions", note: "Browse by chapter", icon: "questions" },
  { href: "/student/mock-tests", label: "Mock tests", note: "Full timed papers", icon: "mock" },
  { href: "/student/revision-tests", label: "Revision tests", note: "One chapter, quick", icon: "revision" },
  { href: "/student/results", label: "My results", note: "Every test you took", icon: "results" },
  { href: "#weak", label: "Weak topics", note: "What to revise", icon: "target" },
  { href: "#qotd", label: "Question of the day", note: "One a day", icon: "study" },
];

export default function StudyPage() {
  const session = useSession();
  const [classLevel, setClassLevel] = useClassLevel();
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
  const forYou = tests.filter((t) => t.classLevel === classLevel).slice(0, 4);
  const average = attempts ? averageOf(attempts) : null;

  return (
    <div className="stack" style={{ gap: "1.5rem" }}>
      <div className="row-between">
        <h1 style={{ fontSize: "1.8rem", margin: 0 }}>Study</h1>
        <div className="stats" aria-label="Your progress">
          <span className="stat" title="Days in a row with a test">
            <span style={{ color: "var(--copper)" }}><Icon name="flame" size={20} /></span>
            {attempts ? streakOf(attempts) : 0}
            <span className="sr-only"> day streak</span>
          </span>
          <span className="stat" title="10 points for every mark earned">
            <span style={{ color: "var(--emerald)", fontSize: "0.75rem" }}>XP</span>
            {attempts ? xpOf(attempts) : 0}
          </span>
        </div>
      </div>

      <section className="banner" aria-label="Your class">
        <div>
          <p className="label">Your class</p>
          <h2>Class {classLevel}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {average === null ? "Take a test to see your average here." : `Average score ${average} percent across ${attempts?.length} tests`}
          </p>
        </div>
        <ClassSwitch value={classLevel} onChange={setClassLevel} />
      </section>

      <section aria-labelledby="practice-title">
        <h2 id="practice-title">Practice</h2>
        <div className="offer-grid">
          {offerings.map((o) => (
            <Link key={o.label} href={o.href} className="offer">
              <span className="offer-ico"><Icon name={o.icon} /></span>
              <span>
                <strong>{o.label}</strong>
                <small>{o.note}</small>
              </span>
              <span className="chev"><Icon name="chevron" size={18} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="foryou-title">
        <h2 id="foryou-title">Tests for you</h2>
        {forYou.length === 0 ? (
          <div className="card">
            <h3>No tests for Class {classLevel} yet</h3>
            <p className="muted">New tests will show up here once they are added.</p>
          </div>
        ) : (
          <ul className="card">
            {forYou.map((t) => (
              <li key={t.id} className="list-row" style={{ alignItems: "center" }}>
                <span>
                  <strong style={{ color: "var(--ink)" }}>{t.title}</strong>
                  <br />
                  <span className="muted">
                    {subjectById(t.subjectId)?.name}, {t.questionIds.length} questions, {testMarks(t)} marks, {t.durationMinutes} min
                  </span>
                </span>
                <Link href={`/student/tests/${t.id}`} className="btn btn-primary" style={{ minHeight: 36 }}>
                  Start
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid2">
        <div id="qotd">
          <QuestionOfTheDay />
        </div>

        <div className="card" id="weak">
          <p className="label">Recommended revision</p>
          {attempts === null ? (
            <div className="skeleton" style={{ height: 70 }} />
          ) : weak.length === 0 ? (
            <p className="muted">
              {attempts.length === 0 ? "Take a test and your weak topics will show up here." : "No weak topics right now. Keep practising."}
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

      <div className="grid2">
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
                    {a.result.earned} of {a.result.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}