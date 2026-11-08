"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";
import CardDoodle, { type DoodleName } from "@/components/CardDoodle";
import OfferFrame from "@/components/OfferFrame";
import GsapNumber from "@/components/GsapNumber";
import GlareHover from "@/components/reactbits/GlareHover/GlareHover";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder";
import { REVISION_THRESHOLD } from "@/lib/scoring";
import { fetchTeacherDoubts, type Doubt } from "@/lib/doubts";
import {
  ACTIVITIES,
  CLASSES,
  SUBJECT,
  WEAK,
  className,
  inSel,
  matchClass,
  scopeText,
  useClassChoice,
  useStored,
} from "@/components/teacher/teacher";

type Slot = { question: string; answer: string };
type Item = { id: string };
type Tone = "emerald" | "blue" | "sand" | "copper";

type ToolCard = {
  href: string;
  title: string;
  line: string;
  icon: IconName;
  tone: Tone;
  doodle: DoodleName;
  isNew?: boolean;
};

const barClass = (pct: number) => (pct >= 75 ? "" : pct >= REVISION_THRESHOLD ? "blue" : "copper");

function formatTimeAgo(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Yesterday" : `${days}d ago`;
}

/* Wave-animated ribbon title, matching the Student Dashboard's QuestionRibbon */
function RibbonTitle({ text }: { text: string }) {
  let n = 0;
  return (
    <span className="ribbon-title" aria-hidden="true">
      {text.split(" ").map((word, w) => (
        <span className="ribbon-word" key={w}>
          {word.split("").map((ch, k) => (
            <span
              key={k}
              className={`ribbon-letter${w === 0 && k === 0 ? " big" : ""}`}
              style={{ "--i": n++ } as React.CSSProperties}
            >
              {ch}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

/* Centered row of teacher tool boxes. Each box uses OfferFrame + GlareHover + CardDoodle + Icon. */
function TeacherOfferGrid({ items, base }: { items: ToolCard[]; base: string }) {
  return (
    <div className="sd-offers tch-offers">
      {items.map((c) => (
        <OfferFrame key={c.href}>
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
              href={`${base}/${c.href}`}
              className={`offer tinted a-${c.tone} has-doodle tch-offer`}
              style={{ width: "100%", height: "100%" }}
            >
              <CardDoodle name={c.doodle} />
              <span className="offer-ico tch-offer-ico">
                <Icon name={c.icon} size={22} />
              </span>
              <span className="tch-offer-body">
                <strong className="tch-offer-title">
                  <span>{c.title}</span>
                  {c.isNew && <span className="tch-new">New</span>}
                </strong>
                <small>{c.line}</small>
              </span>
              <span className="tch-card-go" aria-hidden="true">
                <span>Open</span>
                <Icon name="chevron" size={15} />
              </span>
            </Link>
          </GlareHover>
        </OfferFrame>
      ))}
    </div>
  );
}

/* Teacher home: cheerful mascot spotlight ribbon, centered stat boxes, centered glare-hover tool cards,
   and animated classroom insight panels. Real doubts fetched from Supabase. */
export default function TeacherHome() {
  const pathname = usePathname() ?? "";
  const base = pathname.startsWith("/teacher") ? "/teacher" : "/student/teacher";
  const { sel } = useClassChoice();
  const [qotd] = useStored<Record<string, Slot[]>>("boardprep.teacher.qotd", {});
  const [notes] = useStored<Record<string, Item[]>>("boardprep.teacher.announce", {});
  const [reqs] = useStored<Item[]>("boardprep.teacher.requests", []);
  const [pulseOpen, setPulseOpen] = useState(false);
  const [liveDoubts, setLiveDoubts] = useState<Doubt[] | null>(null);
  const ribbonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchTeacherDoubts({ activeOnly: true })
      .then((data) => {
        if (!cancelled) setLiveDoubts(data);
      })
      .catch(() => {
        if (!cancelled) setLiveDoubts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!pulseOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!ribbonRef.current?.contains(e.target as Node)) setPulseOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPulseOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pulseOpen]);

  const classes = CLASSES.filter((c) => inSel(sel, c.id));
  const students = classes.reduce((n, c) => n + c.students, 0);
  const active = classes.reduce((n, c) => n + c.active, 0);
  const activePct = Math.round((active / Math.max(students, 1)) * 100);
  const avg = Math.round(classes.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(students, 1));

  // Real doubts filtered by the selected class filter
  const filteredDoubts = (liveDoubts ?? []).filter((d) => matchClass(sel, d.classLevel, d.student?.section));
  const doubts = filteredDoubts.length;
  const ready = (qotd[sel] ?? []).filter((s) => s.question.trim() && s.answer.trim()).length;
  const mock = ACTIVITIES[1];
  const mockDid = classes.reduce((n, c) => n + Math.round((c.students * (mock.did[c.id] ?? 0)) / 100), 0);

  const weakChapters = WEAK.filter((w) => inSel(sel, w.classId)).sort((a, b) => b.students - a.students);
  const topWeak = weakChapters[0];
  const oldestDoubt = filteredDoubts[0];

  const activityRows = ACTIVITIES.map((a) => {
    const didCount = classes.reduce((n, c) => n + Math.round((c.students * (a.did[c.id] ?? 0)) / 100), 0);
    const pct = Math.round((didCount / Math.max(students, 1)) * 100);
    return { name: a.name, didCount, pct };
  });

  const dailyTools: ToolCard[] = [
    {
      href: "qotd",
      title: "Question of the Day",
      line: `${ready} of 5 days ready`,
      icon: "questions",
      tone: "emerald",
      doodle: "bulb",
    },
    {
      href: "reports",
      title: "Who did what",
      line: `Mock test: ${mockDid} did, ${students - mockDid} left`,
      icon: "results",
      tone: "blue",
      doodle: "chart",
    },
    {
      href: "doubts",
      title: "Doubts",
      line: liveDoubts === null ? "Loading doubts..." : doubts === 0 ? "All caught up" : `${doubts} open to answer`,
      icon: "doubt",
      tone: "copper",
      doodle: "pencil",
    },
    {
      href: "announcements",
      title: "Announcements",
      line: `${(notes[sel] ?? []).length} posted`,
      icon: "megaphone",
      tone: "sand",
      doodle: "wave",
      isNew: true,
    },
  ];

  const engageTools: ToolCard[] = [
    {
      href: "goals",
      title: "Weekly goal",
      line: "Set a target for the class",
      icon: "target",
      tone: "emerald",
      doodle: "target",
      isNew: true,
    },
    {
      href: "praise",
      title: "Shout-outs",
      line: "Send a kind word to a student",
      icon: "sparkle",
      tone: "sand",
      doodle: "atom",
      isNew: true,
    },
    {
      href: "upload",
      title: "Mock test and video",
      line: "Add a mock test or revision video",
      icon: "upload",
      tone: "blue",
      doodle: "clip",
    },
    {
      href: "requests",
      title: "Ask the admin",
      line: `${reqs.length} request${reqs.length === 1 ? "" : "s"} sent`,
      icon: "send",
      tone: "copper",
      doodle: "book",
    },
  ];

  const statBoxes: {
    label: string;
    sub: string;
    value: number;
    suffix?: string;
    icon: IconName;
    tone: Tone;
    doodle: DoodleName;
  }[] = [
    {
      label: "Students",
      sub: `In ${scopeText(sel)}`,
      value: students,
      icon: "users",
      tone: "emerald",
      doodle: "book",
    },
    {
      label: "Practised this week",
      sub: `${active} of ${students} active`,
      value: activePct,
      suffix: "%",
      icon: "flame",
      tone: "blue",
      doodle: "wave",
    },
    {
      label: "Average score",
      sub: "Across recent tests",
      value: avg,
      suffix: "%",
      icon: "results",
      tone: "sand",
      doodle: "chart",
    },
    {
      label: "Open doubts",
      sub: doubts > 0 ? "Waiting for your reply" : "All caught up!",
      value: doubts,
      icon: "doubt",
      tone: "copper",
      doodle: "bulb",
    },
  ];

  return (
    <>
      {/* Cheerful Mascot Spotlight Ribbon */}
      <div ref={ribbonRef} className={`ribbon-wrap tch-ribbon-wrap ${pulseOpen ? "open" : ""}`}>
        <div className="ribbon" role="group" aria-label={`Classroom spotlight for ${scopeText(sel)}`}>
          <img className="ribbon-mascot bulb" src="/mascot-idea.webp" width={263} height={520} alt="" />
          <span className="ribbon-main">
            <span className="ribbon-top">
              <span className="ribbon-badge">
                <i aria-hidden="true" />
                {doubts > 0 ? `${doubts} doubts open` : "All caught up"}
              </span>
              <RibbonTitle text="Classroom spotlight" />
            </span>
            <span className="ribbon-meta">
              <span className="meta-chip">{sel === "all" ? "All 4 classes" : `Class ${className(sel)}`}</span>
              <span className="meta-chip subject">{SUBJECT}</span>
              <span className="ribbon-gem" aria-hidden="true" />
              <span className="meta-chip chapter">
                {topWeak ? `Focus: ${topWeak.chapter} (${topWeak.students} students)` : `${ready}/5 QOTD ready`}
              </span>
            </span>
          </span>
          <button
            type="button"
            className="ribbon-cta-btn"
            aria-expanded={pulseOpen}
            aria-controls="tch-pulse-box"
            aria-label="Open 2-minute classroom check"
            onClick={() => setPulseOpen((o) => !o)}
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
              {pulseOpen ? "Close check" : "2-min check"}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </StarBorder>
          </button>
        </div>
        <p className="ribbon-hint">Tap 2-min check to see today&apos;s suggested actions and priority doubts.</p>

        {pulseOpen && (
          <div id="tch-pulse-box" className="ribbon-pop tch-ribbon-pop" role="dialog" aria-label="2-minute classroom check">
            <img className="pop-mascot" src="/mascot-idea-head.webp" width={263} height={244} alt="" />
            <p className="pop-chip">
              {SUBJECT}
              <span aria-hidden="true"> / </span>
              {scopeText(sel)}
            </p>
            <p className="pop-q">
              {topWeak
                ? `${topWeak.students} students in Class ${className(topWeak.classId)} scored under 60% in ${topWeak.chapter}.`
                : `Great momentum! ${activePct}% of students practised this week.`}
            </p>
            {oldestDoubt && (
              <div className="pop-result try" style={{ marginBottom: "0.85rem" }}>
                <p className="pop-verdict">Oldest doubt ({formatTimeAgo(oldestDoubt.createdAt)})</p>
                <p style={{ margin: 0 }}>
                  <strong>{oldestDoubt.student?.name || oldestDoubt.student?.email || "Student"} (Class {oldestDoubt.classLevel}{oldestDoubt.student?.section ? `-${oldestDoubt.student.section}` : ""}):</strong> &ldquo;{oldestDoubt.text}&rdquo;
                </p>
              </div>
            )}
            <div className="tch-pop-actions">
              <Link href={`${base}/doubts`} className="pop-btn tch-pop-link" onClick={() => setPulseOpen(false)}>
                Answer doubts ({doubts})
              </Link>
              <Link href={`${base}/reports`} className="pop-btn ghost tch-pop-link" onClick={() => setPulseOpen(false)}>
                Review weak chapters
              </Link>
            </div>
            <p className="pop-touch">Tap outside this box, or press Escape, to close it.</p>
          </div>
        )}
      </div>

      {/* Centered Cheerful Stat Boxes */}
      <section aria-label={`${scopeText(sel)} numbers`} className="tch-sec">
        <div className="tch-stats">
          {statBoxes.map((s) => (
            <div key={s.label} className={`card tinted a-${s.tone} has-doodle tch-stat`}>
              <CardDoodle name={s.doodle} />
              <span className="offer-ico tch-stat-ico">
                <Icon name={s.icon} size={20} />
              </span>
              <strong className="tch-stat-num">
                <GsapNumber to={s.value} suffix={s.suffix ?? ""} duration={1.1} />
              </strong>
              <span className="tch-stat-label">{s.label}</span>
              <small className="tch-stat-sub">{s.sub}</small>
            </div>
          ))}
        </div>
      </section>

      {/* Section 1: Daily classroom (4 centered GlareHover cards) */}
      <section aria-labelledby="tch-daily-title" className="tch-sec">
        <div className="tch-sec-head">
          <h2 id="tch-daily-title">Daily classroom</h2>
          <p className="muted">Quick actions for today&apos;s lessons, questions, and student doubts</p>
        </div>
        <TeacherOfferGrid items={dailyTools} base={base} />
      </section>

      {/* Section 2: Engage and manage (4 centered GlareHover cards) */}
      <section aria-labelledby="tch-engage-title" className="tch-sec">
        <div className="tch-sec-head">
          <h2 id="tch-engage-title">Engage and build</h2>
          <p className="muted">Motivate students with weekly goals, praise, and fresh study material</p>
        </div>
        <TeacherOfferGrid items={engageTools} base={base} />
      </section>

      {/* Bottom Insight Panels */}
      <div className="grid2 sd-grid tch-grid">
        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-blue has-doodle tch-panel" aria-labelledby="tch-act-title">
            <CardDoodle name="atom" />
            <div className="sd-card-head tch-card-head">
              <p className="label" id="tch-act-title">Class activity completion</p>
              <Link href={`${base}/reports`} className="tch-mini-link">Full report</Link>
            </div>
            <ul className="sd-topics">
              {activityRows.map((a) => (
                <li key={a.name}>
                  <div className="sd-topic-head">
                    <span className="sd-topic-name">
                      {a.name}
                      {a.pct < REVISION_THRESHOLD && <span className="sd-flag">Low turn-out</span>}
                    </span>
                    <strong className="sd-topic-val">{a.pct}%</strong>
                  </div>
                  <div className={`bar ${barClass(a.pct)}`} role="img" aria-label={`${a.name}: ${a.pct} percent completed`}>
                    <div style={{ width: `${a.pct}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="muted sd-note">Showing completion across {students} students in {scopeText(sel)}.</p>
          </section>
        </AnimatedContent>

        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-copper has-doodle tch-panel" aria-labelledby="tch-weak-title">
            <CardDoodle name="target" />
            <div className="sd-card-head tch-card-head">
              <p className="label" id="tch-weak-title">Chapters needing revision</p>
              <Link href={`${base}/goals`} className="tch-mini-link">Set weekly goal</Link>
            </div>
            {weakChapters.length === 0 ? (
              <p className="muted">No chapters under {REVISION_THRESHOLD}% for this class.</p>
            ) : (
              <ul className="sd-list">
                {weakChapters.map((w) => (
                  <li key={w.classId + w.chapter}>
                    <span>
                      <Link href={`${base}/reports`}>
                        <strong>{w.chapter}</strong>
                      </Link>
                      <span className="tch-class">{className(w.classId)}</span>
                    </span>
                    <span className="sd-score" style={{ color: "var(--copper)" }}>
                      {w.students} students &lt;60%
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="muted sd-note">Assign a revision sheet or mock paper to boost confidence.</p>
          </section>
        </AnimatedContent>
      </div>

      {filteredDoubts.length > 0 && (
        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-emerald has-doodle tch-panel" aria-labelledby="tch-recent-doubts">
            <CardDoodle name="wave" />
            <div className="sd-card-head tch-card-head">
              <p className="label" id="tch-recent-doubts">Student doubts waiting for you</p>
              <Link href={`${base}/doubts`} className="tch-mini-link">Answer all ({filteredDoubts.length})</Link>
            </div>
            <ul className="sd-list">
              {filteredDoubts.map((d) => (
                <li key={d.id}>
                  <span>
                    <Link href={`${base}/doubts`}>
                      <strong>{d.student?.name || d.student?.email || "Student"}</strong>: {d.text}
                    </Link>
                    <span className="tch-class">Class {d.classLevel}{d.student?.section ? `-${d.student.section}` : ""}</span>
                  </span>
                  <span className="sd-score">
                    {formatTimeAgo(d.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </AnimatedContent>
      )}
    </>
  );
}
