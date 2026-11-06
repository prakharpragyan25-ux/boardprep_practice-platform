"use client";

import { useRef } from "react";
import Link from "next/link";
import "@/styles/student-dashboard.css";
import "@/styles/teacher.css";
import { useSession } from "@/components/session";
import Icon, { type IconName } from "@/components/Icon";
import StatOrb from "@/components/StatOrb";
import SplitText from "@/components/reactbits/SplitText/SplitText";
import TextType from "@/components/reactbits/TextType/TextType";
import OfferFrame from "@/components/OfferFrame";
import GlareHover from "@/components/reactbits/GlareHover/GlareHover";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import CardDoodle, { type DoodleName } from "@/components/CardDoodle";
import { useDashboardIntro } from "@/components/useDashboardIntro";
import {
  ACTIVITIES,
  CLASSES,
  DOUBTS,
  WEAK,
  inSel,
  scopeText,
  useClassChoice,
  useStored,
} from "@/components/teacher/teacher";

type Tone = "emerald" | "blue" | "sand" | "copper";

type CardItem = {
  href: string;
  label: string;
  note: string;
  icon: IconName;
  tone: Tone;
  doodle: DoodleName;
};

type Slot = { question: string; answer: string };
type Item = { id: string };

const barClass = (pct: number) => (pct >= 75 ? "" : pct >= 60 ? "blue" : "copper");

/* Reusable OfferGrid matching the student dashboard 4-across responsive layout */
function OfferGrid({ items }: { items: CardItem[] }) {
  return (
    <div className="sd-offers">
      {items.map((o) => (
        <OfferFrame key={o.label}>
          <GlareHover
            className="rb-box"
            width="100%"
            height="100%"
            background="transparent"
            borderColor="transparent"
            borderRadius="12px"
            glareColor="#f6e7d6"
            glareOpacity={0.22}
          >
            <Link
              href={o.href}
              className={`offer tinted a-${o.tone} has-doodle`}
              style={{ width: "100%", height: "100%" }}
            >
              <CardDoodle name={o.doodle} />
              <span className="offer-ico">
                <Icon name={o.icon} />
              </span>
              <span>
                <strong>{o.label}</strong>
                <small>{o.note}</small>
              </span>
              <span className="chev">
                <Icon name="chevron" size={18} />
              </span>
            </Link>
          </GlareHover>
        </OfferFrame>
      ))}
    </div>
  );
}

export default function TeacherDashboardPage() {
  const session = useSession();
  const { sel, setSel } = useClassChoice();
  const rootRef = useRef<HTMLDivElement>(null);
  useDashboardIntro(rootRef);

  const [qotd] = useStored<Record<string, Slot[]>>("boardprep.teacher.qotd", {});
  const [notes] = useStored<Record<string, Item[]>>("boardprep.teacher.announce", {});
  const [reqs] = useStored<Item[]>("boardprep.teacher.requests", []);

  // Filtered dataset calculations based on class chip selection
  const classes = CLASSES.filter((c) => inSel(sel, c.id));
  const students = classes.reduce((n, c) => n + c.students, 0);
  const active = classes.reduce((n, c) => n + c.active, 0);
  const avg = Math.round(
    classes.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(students, 1)
  );

  const doubtsList = DOUBTS.filter((d) => inSel(sel, d.classId));
  const doubts = doubtsList.length;
  const ready = (qotd[sel] ?? []).filter((s) => s.question.trim() && s.answer.trim()).length;
  const mock = ACTIVITIES[1];
  const mockDid = classes.reduce(
    (n, c) => n + Math.round((c.students * (mock.did[c.id] ?? 0)) / 100),
    0
  );

  // Section 1: Daily Teaching & Practice
  const teachingTools: CardItem[] = [
    {
      href: "/teacher/qotd",
      label: "Question of the Day",
      note: `${ready} of 5 days scheduled`,
      icon: "target",
      tone: "emerald",
      doodle: "target",
    },
    {
      href: "/teacher/reports",
      label: "Who did what",
      note: `Mock test: ${mockDid} completed`,
      icon: "results",
      tone: "blue",
      doodle: "chart",
    },
    {
      href: "/teacher/doubts",
      label: "Student doubts",
      note: `${doubts} open doubts waiting`,
      icon: "doubt",
      tone: "sand",
      doodle: "pencil",
    },
    {
      href: "/teacher/announcements",
      label: "Announcements",
      note: `${(notes[sel] ?? []).length} notices posted`,
      icon: "study",
      tone: "copper",
      doodle: "bulb",
    },
  ];

  // Section 2: Classroom & Content Management
  const classTools: CardItem[] = [
    {
      href: "/teacher/goals",
      label: "Weekly goals",
      note: "Set targets for the class",
      icon: "mock",
      tone: "blue",
      doodle: "target",
    },
    {
      href: "/teacher/praise",
      label: "Shout-outs",
      note: "Send praise to students",
      icon: "flame",
      tone: "sand",
      doodle: "wave",
    },
    {
      href: "/teacher/upload",
      label: "Upload materials",
      note: "Add mock tests & video clips",
      icon: "questions",
      tone: "emerald",
      doodle: "clip",
    },
    {
      href: "/teacher/requests",
      label: "Ask the admin",
      note: `${reqs.length} material requests`,
      icon: "book",
      tone: "copper",
      doodle: "book",
    },
  ];

  // Chapter performance data
  const sampleTopics = [
    { name: "Quadratic Equations", pct: Math.min(100, Math.round(avg * 0.94)) },
    { name: "Trigonometry", pct: Math.min(100, Math.round(avg * 1.08)) },
    { name: "Arithmetic Progressions", pct: Math.min(100, Math.round(avg * 1.15)) },
    { name: "Integrals & Calculus", pct: Math.min(100, Math.round(avg * 0.82)) },
    { name: "Matrices & Determinants", pct: Math.min(100, Math.round(avg * 1.02)) },
  ].sort((a, b) => a.pct - b.pct);

  const weakChapters = WEAK.filter((w) => inSel(sel, w.classId)).sort(
    (a, b) => b.students - a.students
  );

  return (
    <div className="stack sd" ref={rootRef} style={{ width: "100%" }}>
      {/* 1. Header with Rise animation and interactive StatOrbs */}
      <header className="sd-head">
        <div>
          <SplitText
            text={`Hello, ${session.displayName}`}
            tag="h1"
            className="sd-title"
            splitType="chars"
            effect="rise"
            trigger="load"
          />
          <TextType
            as="p"
            className="muted sd-sub"
            text="Manage your curriculum, review student doubts, and track performance across all classes."
            typingSpeed={20}
            initialDelay={400}
            showCursor={false}
            loop={false}
          />
        </div>
        <div className="stats" aria-label="Class performance statistics">
          <StatOrb
            tone="streak"
            value={active}
            tip={`${active} of ${students} students in ${scopeText(sel)} practised this week.`}
          >
            <Icon name="flame" size={18} />
          </StatOrb>
          <StatOrb
            tone="xp"
            value={avg}
            tip={`${avg}% class average score across ${scopeText(sel)}.`}
          >
            <span className="orb-xp-l">%</span>
          </StatOrb>
          <StatOrb
            tone="streak"
            value={doubts}
            tip={`${doubts} open student doubts awaiting your reply.`}
          >
            <Icon name="doubt" size={18} />
          </StatOrb>
        </div>
      </header>

      {/* 2. Cheerful Class Filter Bar */}
      <div className="tch-chips-bar" role="group" aria-label="Select class to view">
        <span className="tch-chips-tag">Select Class:</span>
        <div className="tch-chips">
          {[{ id: "all", name: `All classes (${CLASSES.reduce((n, c) => n + c.students, 0)})` }, ...CLASSES.map(c => ({ id: c.id, name: `${c.name} (${c.students})` }))].map((c) => (
            <button
              key={c.id}
              type="button"
              className="tch-chip"
              aria-pressed={sel === c.id}
              onClick={() => setSel(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Section: Daily Teaching & Practice (4-across GlareHover grid) */}
      <section aria-labelledby="teaching-tools-title">
        <h2 id="teaching-tools-title">Daily teaching & practice</h2>
        <OfferGrid items={teachingTools} />
      </section>

      {/* 4. Section: Classroom & Content Tools (4-across GlareHover grid) */}
      <section aria-labelledby="class-mgmt-title">
        <h2 id="class-mgmt-title">Classroom tools</h2>
        <OfferGrid items={classTools} />
      </section>

      {/* 5. Section: Topic Performance & Areas Needing Review (2 columns across) */}
      <div className="grid2 sd-grid">
        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-blue has-doodle" aria-labelledby="tch-topics">
            <CardDoodle name="atom" />
            <div className="sd-card-head">
              <p className="label" id="tch-topics">Topic mastery · {scopeText(sel)}</p>
            </div>
            <ul className="sd-topics">
              {sampleTopics.map((t) => (
                <li key={t.name}>
                  <div className="sd-topic-head">
                    <span className="sd-topic-name">
                      {t.name}
                      {t.pct < 65 && <span className="sd-flag">Needs practice</span>}
                    </span>
                    <strong className="sd-topic-val">{t.pct}%</strong>
                  </div>
                  <div className={`bar ${barClass(t.pct)}`} role="img" aria-label={`${t.name}: ${t.pct} percent`}>
                    <div style={{ width: `${t.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="muted sd-note">Bars under 65% are flagged for priority attention.</p>
          </section>
        </AnimatedContent>

        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-copper has-doodle" aria-labelledby="tch-weak">
            <CardDoodle name="target" />
            <div className="sd-card-head">
              <p className="label" id="tch-weak">Topics needing attention</p>
            </div>
            {weakChapters.length === 0 ? (
              <p className="muted">All chapters are performing above target threshold.</p>
            ) : (
              <ul className="sd-list">
                {weakChapters.slice(0, 4).map((w) => (
                  <li key={`${w.classId}-${w.chapter}`}>
                    <div>
                      <Link href="/teacher/qotd" style={{ fontWeight: 600 }}>
                        {w.chapter}
                      </Link>
                      <small style={{ display: "block", color: "var(--ink-muted)", fontSize: "0.82rem" }}>
                        Class {w.classId.toUpperCase()} · {w.students} students below benchmark
                      </small>
                    </div>
                    <Link href="/teacher/qotd" className="btn btn-ghost" style={{ fontSize: "0.82rem", padding: "0.3rem 0.75rem", minHeight: "36px" }}>
                      Assign QOTD →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </AnimatedContent>
      </div>

      {/* 6. Section: Pending Student Doubts (Vibrant full-width Emerald Card) */}
      <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
        <section className="card tinted a-emerald has-doodle" aria-labelledby="tch-doubts-recent">
          <CardDoodle name="wave" />
          <div className="sd-card-head">
            <div>
              <p className="label" id="tch-doubts-recent">Pending student doubts</p>
              <small className="muted">{scopeText(sel)} · {doubtsList.length} questions waiting</small>
            </div>
            <Link href="/teacher/doubts" className="btn btn-ghost" style={{ fontSize: "0.85rem", minHeight: "36px" }}>
              View all doubts ({doubtsList.length}) →
            </Link>
          </div>

          {doubtsList.length === 0 ? (
            <p className="muted">All doubts in {scopeText(sel)} are answered! Great work.</p>
          ) : (
            <ul className="sd-list">
              {doubtsList.slice(0, 4).map((d) => (
                <li key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                      <strong>{d.student}</strong>
                      <span className="tch-class">{d.classId.toUpperCase()}</span>
                      <small className="muted">{d.days === 0 ? "Today" : `${d.days}d ago`}</small>
                    </div>
                    <p style={{ margin: "0.25rem 0 0", color: "var(--ink)", fontSize: "0.95rem" }}>
                      {d.text}
                    </p>
                  </div>
                  <Link href="/teacher/doubts" className="btn btn-primary" style={{ flex: "none", fontSize: "0.82rem", padding: "0.35rem 0.9rem", minHeight: "36px" }}>
                    Reply
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </AnimatedContent>

      {/* 7. Section: Activity Participation Summary */}
      <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
        <section className="card tinted a-sand has-doodle" aria-labelledby="tch-activity-table">
          <CardDoodle name="chart" />
          <div className="sd-card-head">
            <p className="label" id="tch-activity-table">Class activity overview · {scopeText(sel)}</p>
          </div>
          <div className="tch-table-wrap">
            <table className="tch-table">
              <thead>
                <tr>
                  <th scope="col">Activity</th>
                  <th scope="col">Completed</th>
                  <th scope="col">Pending</th>
                  <th scope="col">Class Average</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {ACTIVITIES.map((a) => {
                  const did = classes.reduce((n, c) => n + Math.round((c.students * (a.did[c.id] ?? 0)) / 100), 0);
                  const score = a.score
                    ? Math.round(classes.reduce((n, c) => n + (a.score?.[c.id] ?? 0) * c.students, 0) / Math.max(students, 1))
                    : null;
                  const pct = Math.round((did / Math.max(students, 1)) * 100);
                  return (
                    <tr key={a.name}>
                      <td>
                        <strong>{a.name}</strong>
                      </td>
                      <td>
                        {did} of {students} <small>({pct}%)</small>
                      </td>
                      <td>{students - did} students</td>
                      <td>
                        {score !== null ? (
                          <strong style={{ color: score >= 65 ? "var(--sage)" : "var(--copper)" }}>{score}%</strong>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        <Link href="/teacher/reports" className="btn btn-ghost" style={{ fontSize: "0.8rem", padding: "0.25rem 0.65rem", minHeight: "32px" }}>
                          Report →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </AnimatedContent>
    </div>
  );
}
