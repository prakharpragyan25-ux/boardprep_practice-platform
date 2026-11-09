"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";
import CardDoodle, { type DoodleName } from "@/components/CardDoodle";
import OfferFrame from "@/components/OfferFrame";
import GsapNumber from "@/components/GsapNumber";
import GlareHover from "@/components/reactbits/GlareHover/GlareHover";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder";
import {
  ACTIVITIES,
  CLASSES,
  DOUBTS,
  SUBJECT,
  WEAK,
  className,
  inSel,
  scopeText,
  useClassChoice,
} from "@/components/teacher/teacher";
import { useSession } from "@/components/session";
import { loadAllDoubts, type Doubt } from "@/lib/doubts";

type Tone = "emerald" | "blue" | "sand" | "copper";

type ToolCard = {
  slug: string;
  label: string;
  note: string;
  icon: IconName;
  tone: Tone;
  doodle: DoodleName;
  badge?: string;
};

export default function TeacherHubPage() {
  const session = useSession();
  const pathname = usePathname() ?? "";
  const { sel } = useClassChoice();
  const [spotOpen, setSpotOpen] = useState(false);
  const [liveDoubts, setLiveDoubts] = useState<Doubt[] | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const basePath = pathname.startsWith("/teacher") ? "/teacher" : "/student/teacher";
  const teacherSubject = session.subject || SUBJECT;

  useEffect(() => {
    let cancelled = false;
    loadAllDoubts()
      .then((list) => {
        if (!cancelled) setLiveDoubts(list);
      })
      .catch(() => {
        /* fallback to sample doubts */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!spotOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setSpotOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSpotOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [spotOpen]);

  const chosen = useMemo(() => CLASSES.filter((c) => inSel(sel, c.id)), [sel]);
  const totalStudents = useMemo(() => chosen.reduce((n, c) => n + c.students, 0), [chosen]);
  const totalActive = useMemo(() => chosen.reduce((n, c) => n + c.active, 0), [chosen]);
  const activePct = Math.round((totalActive / Math.max(totalStudents, 1)) * 100);
  const avgScore = Math.round(
    chosen.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(totalStudents, 1)
  );

  const filteredSampleDoubts = useMemo(
    () => DOUBTS.filter((d) => inSel(sel, d.classId)),
    [sel]
  );

  const pendingDoubtCount = useMemo(() => {
    if (liveDoubts && liveDoubts.length > 0) {
      return liveDoubts.filter((d) => d.status === "pending").length;
    }
    return filteredSampleDoubts.length;
  }, [liveDoubts, filteredSampleDoubts]);

  const weakChapters = useMemo(
    () => WEAK.filter((w) => inSel(sel, w.classId)).sort((a, b) => b.students - a.students),
    [sel]
  );

  const topWeak = weakChapters[0] ?? WEAK[0];

  const activityRows = useMemo(
    () =>
      ACTIVITIES.map((a) => {
        const didCount = chosen.reduce(
          (n, c) => n + Math.round((c.students * (a.did[c.id] ?? 0)) / 100),
          0
        );
        const pct = Math.round((didCount / Math.max(totalStudents, 1)) * 100);
        const score = a.score
          ? Math.round(
              chosen.reduce((n, c) => n + (a.score?.[c.id] ?? 0) * c.students, 0) /
                Math.max(totalStudents, 1)
            )
          : null;
        return { name: a.name, didCount, pct, score };
      }),
    [chosen, totalStudents]
  );

  const tools: ToolCard[] = [
    {
      slug: "doubts",
      label: "Doubts inbox",
      note: "Reply to student questions with kind explanations",
      icon: "doubt",
      tone: "copper",
      doodle: "pencil",
      badge: `${pendingDoubtCount} open`,
    },
    {
      slug: "upload",
      label: "Mock tests & uploads",
      note: "Build custom mock papers or share revision videos",
      icon: "upload",
      tone: "blue",
      doodle: "clip",
      badge: "Builder",
    },
    {
      slug: "announcements",
      label: "Class announcements",
      note: "Post exam reminders, tips and pinned updates",
      icon: "megaphone",
      tone: "sand",
      doodle: "wave",
      badge: "Live",
    },
    {
      slug: "qotd",
      label: "Question of the Day",
      note: "Schedule daily practice questions up to 5 days ahead",
      icon: "questions",
      tone: "emerald",
      doodle: "bulb",
    },
    {
      slug: "reports",
      label: "Class reports",
      note: "See who completed each activity and spot weak chapters",
      icon: "results",
      tone: "blue",
      doodle: "chart",
    },
    {
      slug: "goals",
      label: "Weekly goals",
      note: "Set target practice questions per student each week",
      icon: "target",
      tone: "emerald",
      doodle: "target",
    },
    {
      slug: "praise",
      label: "Shout-outs",
      note: "Send one-tap encouragement notes to students",
      icon: "sparkle",
      tone: "sand",
      doodle: "atom",
    },
    {
      slug: "requests",
      label: "Request content",
      note: "Ask the admin to upload books, PYQs or mock papers",
      icon: "send",
      tone: "copper",
      doodle: "book",
    },
  ];

  return (
    <div className="tch-content">
      {/* Classroom spotlight ribbon */}
      <div ref={wrapRef} className={`ribbon-wrap ${spotOpen ? "open" : ""}`}>
        <div className="ribbon" role="group" aria-label="Today's classroom suggestion">
          <img
            className="ribbon-mascot bulb"
            src="/mascot-idea.webp"
            width={263}
            height={520}
            alt=""
          />
          <span className="ribbon-main">
            <span className="ribbon-top">
              <span className="ribbon-badge">
                <i aria-hidden="true" />
                Today&apos;s focus
              </span>
              <span className="ribbon-title">
                {topWeak
                  ? `${topWeak.students} students need help in ${topWeak.chapter}`
                  : "All classes on track today"}
              </span>
            </span>
            <span className="ribbon-meta">
              <span className="meta-chip">
                {topWeak ? `Class ${className(topWeak.classId)}` : scopeText(sel)}
              </span>
              <span className="meta-chip subject">{teacherSubject}</span>
              <span className="ribbon-gem" aria-hidden="true" />
              <span className="meta-chip chapter">{pendingDoubtCount} open doubts</span>
            </span>
          </span>
          <button
            type="button"
            className="ribbon-cta-btn"
            aria-expanded={spotOpen}
            aria-controls="tch-spot-box"
            onClick={() => setSpotOpen((o) => !o)}
          >
            <StarBorder
              as="span"
              className="ribbon-cta"
              aria-hidden="true"
              color="var(--cream)"
              trailColor="var(--yellow)"
              duration={4}
              thickness={2}
              radius={999}
              backgroundColor="var(--yellow)"
              textColor="var(--navy-deep)"
            >
              Act now
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </StarBorder>
          </button>
        </div>
        <p className="ribbon-hint">Tap Act now to review today&apos;s top classroom recommendation.</p>

        {spotOpen && (
          <div id="tch-spot-box" className="ribbon-pop" role="dialog" aria-label="Classroom action">
            <img
              className="pop-mascot"
              src="/mascot-idea-head.webp"
              width={263}
              height={244}
              alt=""
            />
            <p className="pop-chip">
              {teacherSubject}
              <span aria-hidden="true"> · </span>
              {scopeText(sel)}
            </p>
            <p className="pop-q">
              {topWeak
                ? `${topWeak.students} students in Class ${className(topWeak.classId)} scored under 60% in ${topWeak.chapter}. Assigning a short mock or answering open doubts can boost confidence before the next test.`
                : "Students are keeping up with daily practice. Check open doubts or schedule the next Question of the Day."}
            </p>
            <div className="tch-pop-actions">
              <Link href={`${basePath}/upload`} className="pop-btn tch-pop-link">
                Create practice test
              </Link>
              <Link href={`${basePath}/doubts`} className="pop-btn ghost tch-pop-link">
                Answer doubts ({pendingDoubtCount})
              </Link>
            </div>
            <p className="pop-touch">Tap outside this box, or press Escape, to close it.</p>
          </div>
        )}
      </div>

      {/* 4-column classroom pulse summary */}
      <section className="tch-sec" aria-labelledby="tch-pulse-title">
        <div className="tch-sec-head">
          <h2 id="tch-pulse-title">Classroom pulse</h2>
          <p>Quick numbers across {scopeText(sel)} this week.</p>
        </div>
        <div className="tch-stats">
          <div className="card tinted a-emerald has-doodle tch-stat">
            <CardDoodle name="atom" />
            <span className="tch-stat-ico">
              <Icon name="users" size={20} />
            </span>
            <span className="tch-stat-num">
              <GsapNumber to={totalActive} />
            </span>
            <span className="tch-stat-label">Active students</span>
            <span className="tch-stat-sub">
              {activePct}% of {totalStudents} students
            </span>
          </div>

          <div className="card tinted a-blue has-doodle tch-stat">
            <CardDoodle name="chart" />
            <span className="tch-stat-ico">
              <Icon name="results" size={20} />
            </span>
            <span className="tch-stat-num">
              <GsapNumber to={avgScore} suffix="%" />
            </span>
            <span className="tch-stat-label">Class average</span>
            <span className="tch-stat-sub">Across recent practice</span>
          </div>

          <div className="card tinted a-copper has-doodle tch-stat">
            <CardDoodle name="pencil" />
            <span className="tch-stat-ico">
              <Icon name="doubt" size={20} />
            </span>
            <span className="tch-stat-num">
              <GsapNumber to={pendingDoubtCount} />
            </span>
            <span className="tch-stat-label">Open doubts</span>
            <span className="tch-stat-sub">Waiting for your reply</span>
          </div>

          <div className="card tinted a-sand has-doodle tch-stat">
            <CardDoodle name="target" />
            <span className="tch-stat-ico">
              <Icon name="target" size={20} />
            </span>
            <span className="tch-stat-num">
              <GsapNumber to={weakChapters.length} />
            </span>
            <span className="tch-stat-label">Focus chapters</span>
            <span className="tch-stat-sub">Under 60% class score</span>
          </div>
        </div>
      </section>

      {/* Teacher tools grid */}
      <section className="tch-sec" aria-labelledby="tch-tools-title">
        <div className="tch-sec-head">
          <h2 id="tch-tools-title">Teacher toolkit</h2>
          <p>Everything you need to guide {scopeText(sel)} in one place.</p>
        </div>
        <div className="tch-offers">
          {tools.map((t) => (
            <OfferFrame key={t.slug}>
              <GlareHover
                className="rb-box"
                width="100%"
                height="100%"
                background="transparent"
                borderColor="transparent"
                borderRadius="14px"
                glareColor="#f6e7d6"
                glareOpacity={0.22}
              >
                <Link
                  href={`${basePath}/${t.slug}`}
                  className={`offer tch-offer tinted a-${t.tone} has-doodle`}
                  style={{ width: "100%", height: "100%" }}
                >
                  <CardDoodle name={t.doodle} />
                  <span className="tch-offer-ico">
                    <Icon name={t.icon} size={22} />
                  </span>
                  <span className="tch-offer-body">
                    <strong className="tch-offer-title">
                      {t.badge && (
                        <span className="tch-new">
                          <span className="tch-new-dot" aria-hidden="true" />
                          {t.badge}
                        </span>
                      )}
                      <span className="tch-offer-title-text">{t.label}</span>
                    </strong>
                    <small>{t.note}</small>
                  </span>
                  <span className="tch-card-go">
                    Open <Icon name="chevron" size={14} />
                  </span>
                </Link>
              </GlareHover>
            </OfferFrame>
          ))}
        </div>
      </section>

      {/* Bottom insight panels */}
      <div className="grid2 sd-grid tch-grid">
        <AnimatedContent
          className="rb-scroll"
          distance={48}
          duration={0.8}
          ease="power3.out"
          threshold={0.12}
        >
          <section className="card tinted a-blue has-doodle tch-panel" aria-labelledby="tch-act-head">
            <CardDoodle name="chart" />
            <div className="tch-card-head">
              <p className="label" id="tch-act-head">
                Activity participation
              </p>
              <Link href={`${basePath}/reports`} className="tch-mini-link">
                Full report →
              </Link>
            </div>
            <ul className="sd-topics">
              {activityRows.map((a) => (
                <li key={a.name}>
                  <div className="sd-topic-head">
                    <span className="sd-topic-name">
                      {a.name}
                      {a.pct < 60 && <span className="sd-flag">Needs nudge</span>}
                    </span>
                    <strong className="sd-topic-val">
                      {a.pct}% ({a.didCount}/{totalStudents})
                    </strong>
                  </div>
                  <div
                    className={`bar ${a.pct >= 70 ? "" : a.pct >= 55 ? "blue" : "copper"}`}
                    role="img"
                    aria-label={`${a.name}: ${a.pct} percent completed`}
                  >
                    <div style={{ width: `${a.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </AnimatedContent>

        <AnimatedContent
          className="rb-scroll"
          distance={48}
          duration={0.8}
          ease="power3.out"
          threshold={0.12}
        >
          <section
            className="card tinted a-copper has-doodle tch-panel"
            aria-labelledby="tch-weak-head"
          >
            <CardDoodle name="target" />
            <div className="tch-card-head">
              <p className="label" id="tch-weak-head">
                Chapters & doubts needing attention
              </p>
              <Link href={`${basePath}/doubts`} className="tch-mini-link">
                All doubts →
              </Link>
            </div>
            <ul className="sd-list">
              {weakChapters.map((w) => (
                <li key={`${w.classId}-${w.chapter}`}>
                  <span>
                    <strong>{w.chapter}</strong>{" "}
                    <span className="tch-class">Class {className(w.classId)}</span>
                    <span className="sd-flag">Weak chapter</span>
                  </span>
                  <span className="sd-score">{w.students} students</span>
                </li>
              ))}
              {filteredSampleDoubts.slice(0, 3).map((d) => (
                <li key={d.id}>
                  <Link href={`${basePath}/doubts`}>
                    {d.student}: &ldquo;{d.text}&rdquo;
                  </Link>
                  <span className="sd-score">Class {className(d.classId)}</span>
                </li>
              ))}
            </ul>
          </section>
        </AnimatedContent>
      </div>
    </div>
  );
}