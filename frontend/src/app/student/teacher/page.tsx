"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";
import CardDoodle, { type DoodleName } from "@/components/CardDoodle";
import OfferFrame from "@/components/OfferFrame";
import GlareHover from "@/components/reactbits/GlareHover/GlareHover";
import {
  ACTIVITIES,
  CLASSES,
  DOUBTS,
  WEAK,
  className,
  inSel,
  scopeText,
  useClassChoice,
} from "@/components/teacher/teacher";

type Tone = "emerald" | "blue" | "sand" | "copper";

export default function TeacherHomePage() {
  const { sel } = useClassChoice();
  const pathname = usePathname() ?? "";
  const basePrefix = pathname.startsWith("/teacher") ? "/teacher" : "/student/teacher";

  const chosen = CLASSES.filter((c) => inSel(sel, c.id));
  const totalStudents = chosen.reduce((n, c) => n + c.students, 0);
  const totalActive = chosen.reduce((n, c) => n + c.active, 0);
  const avgScore = Math.round(
    chosen.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(totalStudents, 1)
  );
  const openDoubts = DOUBTS.filter((d) => inSel(sel, d.classId));
  const weakTopics = WEAK.filter((w) => inSel(sel, w.classId));

  const tools: {
    href: string;
    title: string;
    note: string;
    icon: IconName;
    tone: Tone;
    doodle: DoodleName;
    badge?: string;
  }[] = [
    {
      href: `${basePrefix}/mock`,
      title: "Upload Mock Tests",
      note: "Publish timed MCQ and AI-evaluated mock papers for Class 10 or 12",
      icon: "upload",
      tone: "blue",
      doodle: "clip",
      badge: "Mocks",
    },
    {
      href: `${basePrefix}/revision`,
      title: "Upload Revision Sheets",
      note: "Add chapter revision PDFs to Supabase bucket & attach videos",
      icon: "revision",
      tone: "sand",
      doodle: "book",
      badge: "PDFs",
    },
    {
      href: `${basePrefix}/doubts`,
      title: "Student Doubts",
      note: `${openDoubts.length} open doubts waiting for your answer`,
      icon: "doubt",
      tone: "blue",
      doodle: "pencil",
    },
    {
      href: `${basePrefix}/announcements`,
      title: "Announcements",
      note: "Post exam reminders and study tips for your classes",
      icon: "megaphone",
      tone: "emerald",
      doodle: "wave",
    },
    {
      href: `${basePrefix}/reports`,
      title: "Class Reports",
      note: "See activity completion and chapters needing revision",
      icon: "results",
      tone: "copper",
      doodle: "chart",
    },
    {
      href: `${basePrefix}/qotd`,
      title: "Question of the Day",
      note: "Schedule daily practice questions 5 days ahead",
      icon: "questions",
      tone: "emerald",
      doodle: "bulb",
    },
    {
      href: `${basePrefix}/goals`,
      title: "Weekly Goals",
      note: "Set target weekly questions for your students",
      icon: "target",
      tone: "blue",
      doodle: "target",
    },
    {
      href: `${basePrefix}/praise`,
      title: "Send Praise",
      note: "One-tap encouragement messages for students",
      icon: "sparkle",
      tone: "sand",
      doodle: "atom",
    },
    {
      href: `${basePrefix}/requests`,
      title: "Content Requests",
      note: "Request books or board papers from the admin",
      icon: "book",
      tone: "copper",
      doodle: "clip",
    },
  ];

  return (
    <div className="tch-content">
      {/* Quick Stats */}
      <section className="tch-sec" aria-label="Class summary">
        <div className="tch-stats">
          <div className="card tinted a-emerald has-doodle tch-stat">
            <CardDoodle name="atom" />
            <span className="tch-stat-ico">
              <Icon name="users" size={20} />
            </span>
            <span className="tch-stat-num">{totalStudents}</span>
            <span className="tch-stat-label">Students</span>
            <span className="tch-stat-sub">In {scopeText(sel)}</span>
          </div>

          <div className="card tinted a-sand has-doodle tch-stat">
            <CardDoodle name="bulb" />
            <span className="tch-stat-ico">
              <Icon name="flame" size={20} />
            </span>
            <span className="tch-stat-num">{totalActive}</span>
            <span className="tch-stat-label">Active This Week</span>
            <span className="tch-stat-sub">Practising regularly</span>
          </div>

          <div className="card tinted a-blue has-doodle tch-stat">
            <CardDoodle name="chart" />
            <span className="tch-stat-ico">
              <Icon name="results" size={20} />
            </span>
            <span className="tch-stat-num">{avgScore}%</span>
            <span className="tch-stat-label">Class Average</span>
            <span className="tch-stat-sub">Across recent mocks</span>
          </div>

          <div className="card tinted a-copper has-doodle tch-stat">
            <CardDoodle name="pencil" />
            <span className="tch-stat-ico">
              <Icon name="doubt" size={20} />
            </span>
            <span className="tch-stat-num">{openDoubts.length}</span>
            <span className="tch-stat-label">Open Doubts</span>
            <span className="tch-stat-sub">Need teacher review</span>
          </div>
        </div>
      </section>

      {/* Teacher Tools Grid */}
      <section className="tch-sec" aria-labelledby="tch-tools-heading">
        <div className="tch-sec-head">
          <h2 id="tch-tools-heading">Classroom Tools</h2>
          <p>
            Upload revision sheet PDFs to Supabase (<code>REVISION_SHEETS</code>), publish mock tests, and guide{" "}
            {scopeText(sel)}.
          </p>
        </div>

        <div className="tch-offers">
          {tools.map((t) => (
            <OfferFrame key={t.href}>
              <GlareHover
                className="rb-box"
                width="100%"
                height="100%"
                background="transparent"
                borderColor="transparent"
                borderRadius="14px"
                glareColor="#f6e7d6"
                glareOpacity={0.2}
              >
                <Link
                  href={t.href}
                  className={`offer tinted a-${t.tone} has-doodle tch-offer`}
                  style={{ width: "100%", height: "100%" }}
                >
                  <CardDoodle name={t.doodle} />
                  <span className="tch-offer-ico">
                    <Icon name={t.icon} size={22} />
                  </span>
                  <div className="tch-offer-body">
                    <div className="tch-offer-title">
                      {t.badge && (
                        <span className="tch-new">
                          <span className="tch-new-dot" />
                          {t.badge}
                        </span>
                      )}
                      <span className="tch-offer-title-text">{t.title}</span>
                    </div>
                    <small>{t.note}</small>
                  </div>
                  <span className="tch-card-go">
                    Open <Icon name="chevron" size={14} />
                  </span>
                </Link>
              </GlareHover>
            </OfferFrame>
          ))}
        </div>
      </section>

      {/* Bottom Insights Grid */}
      <div className="grid2 tch-grid">
        <section className="card tinted a-blue has-doodle tch-panel">
          <CardDoodle name="atom" />
          <div className="tch-card-head">
            <p className="label" style={{ margin: 0 }}>
              Recent Activity Completion
            </p>
            <Link href={`${basePrefix}/reports`} className="tch-mini-link">
              Full Report →
            </Link>
          </div>
          <ul className="sd-topics">
            {ACTIVITIES.map((a) => {
              const pct = Math.round(
                chosen.reduce((acc, c) => acc + (a.did[c.id] ?? 0) * c.students, 0) /
                  Math.max(totalStudents, 1)
              );
              return (
                <li key={a.name}>
                  <div className="sd-topic-head">
                    <span className="sd-topic-name">{a.name}</span>
                    <strong className="sd-topic-val">{pct}%</strong>
                  </div>
                  <div className="bar">
                    <div style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card tinted a-copper has-doodle tch-panel">
          <CardDoodle name="target" />
          <div className="tch-card-head">
            <p className="label" style={{ margin: 0 }}>
              Chapters Needing Revision
            </p>
            <Link href={`${basePrefix}/revision`} className="tch-mini-link">
              Upload Revision PDF →
            </Link>
          </div>
          <ul className="sd-list">
            {weakTopics.map((w) => (
              <li key={`${w.classId}-${w.chapter}`}>
                <span>
                  <strong>{w.chapter}</strong>
                  <span className="tch-class">Class {className(w.classId)}</span>
                </span>
                <span className="sd-score" style={{ color: "var(--copper)" }}>
                  {w.students} students
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
