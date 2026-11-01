"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import CardDoodle from "@/components/CardDoodle";
import { cohorts, SPREAD_LABELS } from "@/data/cohort";
import { chapterName } from "@/data/content";
import { testTotalMarks } from "@/lib/catalog";
import { useCatalog } from "@/lib/useCatalog";

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const band = (p: number) => (p >= 75 ? "" : p >= 60 ? "blue" : "copper");

export default function TeacherDashboard() {
  const session = useSession();
  const { questions, tests, questionById } = useCatalog();
  const [groupId, setGroupId] = useState("10A");

  const cohort = cohorts.find((c) => c.id === groupId) ?? cohorts[0];
  const topics = [...cohort.topics].sort((a, b) => b.percentage - a.percentage);
  const weakest = topics[topics.length - 1];
  const classQuestions = questions.filter((q) => q.classLevel === cohort.classLevel).length;
  const classTests = tests.filter((t) => t.classLevel === cohort.classLevel);
  const maxSpread = Math.max(...cohort.spread);

  return (
    <div className="stack" style={{ gap: "1.25rem" }}>
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.9rem", margin: 0 }}>Hello, {session.displayName}</h1>
          <p className="muted" style={{ margin: "0.2rem 0 0" }}>
            Class results below are sample data for the design. Questions and tests are real.
          </p>
        </div>
        <div className="seg" role="group" aria-label="Class group">
          {cohorts.map((c) => (
            <button key={c.id} type="button" className={`seg-btn ${c.id === cohort.id ? "on" : ""}`} aria-pressed={c.id === cohort.id} onClick={() => setGroupId(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ribbon-static" role="note">
        <span className="ribbon-label">Class insight</span>
        <span>Weakest topic this week</span>
        <span aria-hidden="true">|</span>
        <span>
          {chapterName(weakest.chapterId)}, {weakest.percentage} percent
        </span>
      </div>

      <section className="card statstrip" aria-label="Class numbers">
        <div>
          <div className="big">{cohort.students}</div>
          <div className="muted">Students</div>
        </div>
        <div>
          <div className="big">{classQuestions}</div>
          <div className="muted">Questions</div>
        </div>
        <div>
          <div className="big">{classTests.length}</div>
          <div className="muted">Tests</div>
        </div>
        <div>
          <div className="big">{cohort.average}%</div>
          <div className="muted">Class average</div>
        </div>
      </section>

      <div className="grid2">
        <section className="card tinted a-blue has-doodle" aria-label="Class performance by topic">
          <CardDoodle name="chart" />
          <p className="label">Class performance by topic</p>
          <ul className="stack" style={{ gap: "0.75rem" }}>
            {topics.map((t) => (
              <li key={t.chapterId}>
                <div className="row-between" style={{ fontSize: "0.9rem" }}>
                  <span>{chapterName(t.chapterId)}</span>
                  <span>
                    {t.percentage}%{t.percentage < 60 ? ", needs revision" : ""}
                  </span>
                </div>
                <div className={`bar ${band(t.percentage)}`} style={{ marginTop: 4 }}>
                  <div style={{ width: `${t.percentage}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="muted" style={{ marginTop: "0.9rem" }}>Orange bars are under 60 percent.</p>
        </section>

        <div className="stack">
          <section className="card" aria-label="Score spread">
            <p className="label">Score spread, last test</p>
            <div className="hist">
              {cohort.spread.map((n, i) => (
                <div key={SPREAD_LABELS[i]} className="hist-col" title={`${SPREAD_LABELS[i]} percent: ${n} students`}>
                  <span className="hist-n">{n}</span>
                  <div className={`hist-bar ${i < 3 ? "weak" : ""}`} style={{ height: `${Math.max(8, (n / maxSpread) * 100)}%` }} />
                  <span className="hist-l">{SPREAD_LABELS[i]}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card tinted a-copper has-doodle" aria-label="Students who need support">
            <CardDoodle name="target" />
            <p className="label">Needs support</p>
            <ul>
              {cohort.needsSupport.map((s) => (
                <li key={s.initials} className="list-row" style={{ alignItems: "center" }}>
                  <span>
                    <span className="ini">{s.initials.replace(/[^A-Z]/g, "")}</span>
                    {s.initials}
                  </span>
                  <strong>{s.percentage}%</strong>
                </li>
              ))}
            </ul>
            <p className="muted" style={{ margin: "0.5rem 0 0" }}>Initials only, to protect privacy.</p>
          </section>
        </div>
      </div>

      <section className="card" aria-label="Recent tests">
        <div className="row-between" style={{ marginBottom: "0.4rem" }}>
          <p className="label" style={{ margin: 0 }}>Recent tests</p>
          <Link href="/teacher/tests">See all tests</Link>
        </div>
        {classTests.length === 0 ? (
          <p className="muted">No tests for this class yet. Build one from the question bank.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="dtable">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Taken</th>
                  <th>Average</th>
                  <th>Marks</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {classTests.slice(0, 4).map((t) => {
                  const taken = t.published ? Math.round(cohort.students * (0.82 + (hash(t.id) % 15) / 100)) : 0;
                  return (
                    <tr key={t.id}>
                      <td>{t.title}</td>
                      <td>{taken} of {cohort.students}</td>
                      <td>{t.published ? `${55 + (hash(t.id + cohort.id) % 25)}%` : "None yet"}</td>
                      <td>{testTotalMarks(t, questionById)}</td>
                      <td><span className={`pill ${t.published ? "" : "draft"}`}>{t.published ? "Published" : "Draft"}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted" style={{ margin: "0.6rem 0 0" }}>Taken and average are sample numbers for the design.</p>
      </section>

      <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
        <Link href="/teacher/questions/new" className="btn btn-primary">Add a question</Link>
        <Link href="/teacher/questions" className="btn btn-ghost">Build a test</Link>
        <Link href="/teacher/tests" className="btn btn-ghost">Manage tests</Link>
      </div>
    </div>
  );
}