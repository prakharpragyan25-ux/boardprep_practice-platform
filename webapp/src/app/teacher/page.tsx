"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";
import OfferFrame from "@/components/OfferFrame";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import CountUp from "@/components/reactbits/CountUp/CountUp";
import { inSel, useClassChoice, useOverview } from "@/components/teacher/teacher";
import { loadAllAnnouncements } from "@/lib/announcements";
import { loadAllDoubts, loadCachedAllDoubts, type Doubt } from "@/lib/doubts";
import { fetchMocks } from "@/lib/mocks";
import { loadTeacherQotd } from "@/lib/qotd";
import { supabase, supabaseConfigured } from "@/lib/supabase";



export default function TeacherHomePage() {
  const { sel } = useClassChoice();
  const { data: live, loading, error, reload } = useOverview();
  const CLASSES = live?.classes ?? [];
  const ACTIVITIES = live?.activities ?? [];
  const WEAK = live?.weak ?? [];
  const className = (id: string) => CLASSES.find((c) => c.id === id)?.name ?? "";
  const scopeText = (x: string) => (x === "all" ? "all your classes" : `Class ${className(x)}`);
  const basePrefix = "/teacher";

  const [doubts, setDoubts] = useState<Doubt[]>(() => loadCachedAllDoubts() ?? []);

  const refreshDoubts = useCallback(async (forceNetwork = false) => {
    try {
      const list = await loadAllDoubts({
        forceNetwork,
        onUpdate: (synced) => setDoubts(synced),
      });
      setDoubts(list);
    } catch {
      // keep existing state
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cached = loadCachedAllDoubts();
    if (cached) setDoubts(cached);

    // Parallelize teacher hub data fetching (doubts, announcements, QOTD, and mock metadata)
    void Promise.allSettled([
      refreshDoubts(false),
      loadAllAnnouncements(),
      loadTeacherQotd(),
      fetchMocks(),
    ]);

    const interval = setInterval(() => {
      if (!cancelled) void refreshDoubts(true);
    }, 60_000);

    let channel: any = null;
    if (supabaseConfigured) {
      try {
        channel = supabase()
          .channel("teacher-home-doubts-sync")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "doubts" },
            () => {
              void refreshDoubts();
            }
          )
          .subscribe();
      } catch {
        // ignore
      }
    }

    return () => {
      cancelled = true;
      clearInterval(interval);
      if (channel) {
        try {
          supabase().removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
  }, [refreshDoubts]);

  const chosen = CLASSES.filter((c) => inSel(sel, c.id));
  const totalStudents = chosen.reduce((n, c) => n + c.students, 0);
  const totalActive = chosen.reduce((n, c) => n + c.active, 0);
  const avgScore = Math.round(
    chosen.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(totalStudents, 1)
  );

  // Filter live doubts from database by active class selection and open/pending status
  const openDoubts = doubts.filter((d) => {
    const isPending = d.status === "open" || d.status === "pending";
    if (!isPending) return false;
    if (!sel || sel === "all") return true;
    if (sel.startsWith("10") || sel === "10" || sel === "c10a" || sel === "c10b") {
      return d.classLevel === 10;
    }
    if (sel.startsWith("12") || sel === "12" || sel === "c12a" || sel === "c12b" || sel === "c12c") {
      return d.classLevel === 12;
    }
    return true;
  });

  const inactiveList = (live?.inactive ?? []).filter((x) => inSel(sel, x.classId));
  const strugglingList = (live?.struggling ?? []).filter((x) => inSel(sel, x.classId));
  const needStudents = [...inactiveList, ...strugglingList];
  const weakTopics = WEAK.filter((w) => inSel(sel, w.classId));

  const tools: {
    href: string;
    title: string;
    note: string;
    icon: IconName;
      badge?: string;
  }[] = [
    {
      href: `${basePrefix}/mock`,
      title: "Upload Mock Tests",
      note: "Publish timed MCQ and AI-evaluated mock papers for Class 10 or 12",
      icon: "upload",
      badge: "Mocks",
    },
    {
      href: `${basePrefix}/revision`,
      title: "Upload Revision Sheets",
      note: "Add chapter revision PDFs & attach videos",
      icon: "revision",
      badge: "PDFs",
    },
    {
      href: `${basePrefix}/doubts`,
      title: "Student Doubts",
      note: `${openDoubts.length} open ${openDoubts.length === 1 ? "doubt" : "doubts"} waiting for your answer`,
      icon: "doubt",
    },
    {
      href: `${basePrefix}/announcements`,
      title: "Announcements",
      note: "Post exam reminders and study tips for your classes",
      icon: "megaphone",
    },
    {
      href: `${basePrefix}/reports`,
      title: "Class Reports",
      note: "See activity completion and chapters needing revision",
      icon: "results",
    },
    {
      href: `${basePrefix}/qotd`,
      title: "Question of the Day",
      note: "Schedule daily practice questions 5 days ahead",
      icon: "questions",
    },
    {
      href: `${basePrefix}/requests`,
      title: "Content Requests",
      note: "Request books or board papers from the admin",
      icon: "book",
    },
    {
      href: `${basePrefix}/ai-chat`,
      title: "Ask AI Assistant",
      note: "Ask anything — subject questions, test ideas, or website help",
      icon: "ai",
      badge: "AI",
    },
  ];

  const stats: { icon: IconName; n: number; suffix?: string; label: string; sub: string; href?: string }[] = [
    { icon: "users", n: totalStudents, label: "Students", sub: `in ${scopeText(sel)}` },
    { icon: "flame", n: totalActive, label: "Active this week", sub: `${totalStudents ? Math.round((totalActive / totalStudents) * 100) : 0}% of students` },
    { icon: "results", n: avgScore, suffix: "%", label: "Class average", sub: "mock test scores" },
    { icon: "doubt", n: openDoubts.length, label: "Open doubts", sub: "waiting for you", href: `${basePrefix}/doubts` },
  ];

  return (
    <div className="tch-content cc">
      {error && (
        <p className="notice" role="alert">
          {error} <button type="button" className="tch-mini-link" onClick={reload}>Try again</button>
        </p>
      )}
      {!error && !loading && CLASSES.length === 0 && (
        <p className="notice">No students are registered yet, so there are no numbers to show. They appear as soon as students sign up and practise.</p>
      )}

      {/* 1. The four numbers that matter */}
      <AnimatedContent className="cc-stats" distance={24} duration={0.7} stagger={0.08} trigger="mount">
        {stats.map((x) => {
          const body = (
            <>
              <span className="cc-stat-ico"><Icon name={x.icon} size={20} /></span>
              <span className="cc-stat-num">
                <CountUp to={x.n} duration={1.1} trigger="load" />
                {x.suffix ?? ""}
              </span>
              <span className="cc-stat-label">{x.label}</span>
              <span className="cc-stat-sub">{x.sub}</span>
            </>
          );
          return x.href ? (
            <Link key={x.label} href={x.href} className="cc-stat">{body}</Link>
          ) : (
            <div key={x.label} className="cc-stat">{body}</div>
          );
        })}
      </AnimatedContent>

      {/* 2. Workbench: tools on the left, who needs help on the right */}
      <div className="cc-bench">
        <section aria-label="Classroom tools">
          <div className="cc-head"><h2>Classroom tools</h2><p>Everything you do in class, one click away.</p></div>
          <div className="cc-tools">
            {tools.map((t, i) => (
              <OfferFrame key={t.href}>
                <Link href={t.href} className={`cc-tool${i === 0 ? " primary" : ""}`}>
                  <span className="cc-tool-ico"><Icon name={t.icon} size={i === 0 ? 28 : 22} /></span>
                  <span className="cc-tool-text">
                    <b>{t.title}</b>
                    <small>{t.note}</small>
                  </span>
                  {t.badge && <span className="cc-tag">{t.badge}</span>}
                  {t.href.endsWith("/doubts") && openDoubts.length > 0 && (
                    <span className="cc-count">{openDoubts.length}</span>
                  )}
                  <span className="cc-go" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                </Link>
              </OfferFrame>
            ))}
          </div>
        </section>

        <aside className="cc-side" aria-label="Needs attention">
          <div className="cc-head"><h2>Needs attention</h2><p>Students to check in on.</p></div>
          <div className="cc-card">
            <h3>Not active in 7 days <span className="cc-pill">{inactiveList.length}</span></h3>
            <ul>
              {inactiveList.slice(0, 5).map((x) => (
                <li key={x.id}>
                  <span>{x.name} <em>{className(x.classId)}</em></span>
                  <small>{x.daysSince === null ? "never" : `${x.daysSince}d ago`}</small>
                </li>
              ))}
              {inactiveList.length === 0 && <li className="cc-none">Everyone practised this week.</li>}
            </ul>
            <Link href={`${basePrefix}/announcements`} className="cc-link">Send a reminder</Link>
          </div>
          <div className="cc-card">
            <h3>Scoring under 40% <span className="cc-pill">{strugglingList.length}</span></h3>
            <ul>
              {strugglingList.slice(0, 5).map((x) => (
                <li key={x.id}>
                  <span>{x.name} <em>{className(x.classId)}</em></span>
                  <small>{x.avg}% avg</small>
                </li>
              ))}
              {strugglingList.length === 0 && <li className="cc-none">No one is below 40%.</li>}
            </ul>
            <Link href={`${basePrefix}/revision`} className="cc-link">Upload a revision sheet</Link>
          </div>
        </aside>
      </div>

      {/* 3. How the class is doing */}
      <div className="cc-two">
        <section className="cc-card cc-panel">
          <div className="cc-panel-head">
            <h3>Activity this week</h3>
            <Link href={`${basePrefix}/reports`} className="cc-link">Full report</Link>
          </div>
          <ul className="cc-bars">
            {ACTIVITIES.map((a) => {
              const pct = Math.round(
                chosen.reduce((acc, c) => acc + (a.did[c.id] ?? 0) * c.students, 0) /
                  Math.max(totalStudents, 1)
              );
              return (
                <li key={a.name}>
                  <div><span>{a.name}</span><strong>{pct}%</strong></div>
                  <div className="cc-bar"><i style={{ width: `${pct}%` }} /></div>
                </li>
              );
            })}
            {ACTIVITIES.length === 0 && <li className="cc-none">Activity appears once students start practising.</li>}
          </ul>
        </section>

        <section className="cc-card cc-panel">
          <div className="cc-panel-head">
            <h3>Chapters to revisit</h3>
            <Link href={`${basePrefix}/revision`} className="cc-link">Add a sheet</Link>
          </div>
          <ul className="cc-chapters">
            {weakTopics.map((w) => (
              <li key={`${w.classId}-${w.chapter}`}>
                <span><b>{w.chapter}</b> <em>{className(w.classId)}</em></span>
                <small>{w.students} {w.students === 1 ? "student" : "students"} under 60%</small>
              </li>
            ))}
            {weakTopics.length === 0 && <li className="cc-none">No chapter is below 60% yet.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
