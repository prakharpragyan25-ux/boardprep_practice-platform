"use client";

import { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/components/session";
import Icon from "@/components/Icon";
import StatOrb from "@/components/StatOrb";
import SplitText from "@/components/reactbits/SplitText/SplitText";
import TextType from "@/components/reactbits/TextType/TextType";
import { useDashboardIntro } from "@/components/useDashboardIntro";
import {
  CLASSES,
  ClassChoiceProvider,
  SUBJECT,
  TEACHER_SUBJECTS,
  TeacherSubjectProvider,
  inSel,
  scopeText,
  useStored,
} from "@/components/teacher/teacher";

/* Shared frame for every teacher page (/teacher routes),
   with cheerful student-dashboard header, StatOrbs, and centered/scrollable class chips across mobile, tablet, and PC. */
export default function TeacherShell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname() ?? "";
  const [sel, setSel] = useStored<string>("boardprep.teacher.class", "all");
  const [previewSubject, setPreviewSubject] = useStored<string>(
    "boardprep.admin.teacher.subject",
    SUBJECT
  );
  const rootRef = useRef<HTMLDivElement>(null);
  useDashboardIntro(rootRef);

  const home =
    pathname === "/teacher" ||
    pathname === "/teacher/dashboard";
  const isUpload =
    pathname.endsWith("/mock") ||
    pathname.endsWith("/revision") ||
    pathname.includes("/upload") ||
    pathname.includes("/ai-chat");

  const teacherHubHref = "/teacher/dashboard";

  if (session.role !== "teacher" && !session.admin) {
    return (
      <div className="tch">
        <p className="notice">The teacher dashboard is a preview and is open to teachers and admins only for now.</p>
      </div>
    );
  }

  const isAdminPreview = session.role === "admin" || Boolean(session.admin);
  const teacherSubject = isAdminPreview ? previewSubject : session.subject || SUBJECT;
  const chosen = CLASSES.filter((c) => inSel(sel, c.id));
  const totalStudents = chosen.reduce((n, c) => n + c.students, 0);
  const totalActive = chosen.reduce((n, c) => n + c.active, 0);
  const activePct = Math.round((totalActive / Math.max(totalStudents, 1)) * 100);
  const avgScore = Math.round(chosen.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(totalStudents, 1));
  const allCount = CLASSES.reduce((n, c) => n + c.students, 0);

  return (
    <TeacherSubjectProvider value={teacherSubject}>
      <ClassChoiceProvider value={{ sel, setSel }}>
        <div className="stack sd tch" ref={rootRef}>
        <div className="tch-banner-note" role="status">
          <div className="tch-banner-left">
            <span className="tch-banner-dot" aria-hidden="true" />
            <span>
              <strong>Teacher Dashboard</strong> · Session for {session.displayName}
            </span>
          </div>
          <Link href="/student/dashboard" className="tch-switch-btn">
            Switch to Student View →
          </Link>
        </div>
        {isAdminPreview && home && (
          <label
            className="tch-preview-subject"
            style={{ display: "flex", alignItems: "center", gap: "0.55rem", fontWeight: 700 }}
          >
            Preview subject
            <select
              className="tch-input"
              aria-label="Choose preview teacher subject"
              value={previewSubject}
              onChange={(event) => setPreviewSubject(event.target.value)}
            >
              {TEACHER_SUBJECTS.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </label>
        )}

        {!home && (
          <div className="tch-back-wrap">
            <Link href={teacherHubHref} className="tch-back">
              <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                <Icon name="chevron" size={16} />
              </span>
              Back to Teacher Hub
            </Link>
          </div>
        )}

        <header className="sd-head tch-head">
          <div className="tch-head-text">
            <SplitText
              key={home ? "home" : "sub"}
              text={home ? `Hello, ${session.displayName}` : "Teacher Hub"}
              tag="h1"
              className="sd-title tch-title"
              splitType="chars"
              effect="rise"
              trigger="load"
            />
            <TextType
              as="p"
              className="muted sd-sub tch-subline"
              text={`${teacherSubject} teacher · ${CLASSES.length} classes · Guiding ${allCount} students with cheerful daily practice.`}
              typingSpeed={20}
              initialDelay={400}
              showCursor={false}
              loop={false}
            />
          </div>

          <div className="stats tch-orbs" aria-label="Classroom pulse">
            <StatOrb
              tone="streak"
              value={activePct}
              tip={`${activePct}% active this week (${totalActive} of ${totalStudents} students in ${scopeText(sel)}).`}
            >
              <Icon name="flame" size={18} />
            </StatOrb>
            <StatOrb
              tone="xp"
              value={avgScore}
              tip={`${avgScore}% class average score across ${scopeText(sel)}.`}
            >
              <span className="orb-xp-l">AVG %</span>
            </StatOrb>
          </div>
        </header>

        {!isUpload && (
          <div className="tch-chips" role="group" aria-label="Choose a class">
            {[
              { id: "all", name: "All classes", count: allCount },
              ...CLASSES.map((c) => ({ id: c.id, name: `Class ${c.name}`, count: c.students })),
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                className="tch-chip"
                aria-pressed={sel === c.id}
                onClick={() => setSel(c.id)}
              >
                <span>{c.name}</span>
                <small className="tch-chip-count">{c.count}</small>
              </button>
            ))}
          </div>
        )}

        {children}
        </div>
      </ClassChoiceProvider>
    </TeacherSubjectProvider>
  );
}