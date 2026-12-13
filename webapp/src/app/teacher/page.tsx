"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/Icon";
import { inSel, useClassChoice, useOverview } from "@/components/teacher/teacher";
import { loadAllAnnouncements } from "@/lib/announcements";
import { loadAllDoubts, loadCachedAllDoubts, type Doubt } from "@/lib/doubts";
import { fetchMocks } from "@/lib/mocks";
import { loadTeacherQotd } from "@/lib/qotd";
import { supabase, supabaseConfigured } from "@/lib/supabase";

const CardDoodle = dynamic(() => import("@/components/CardDoodle"), { ssr: false });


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

  return (
    <div className="tch-content">
      {/* One slim strip of numbers */}
      <section className="tch-sec" aria-label="Class summary">
        <ul className="tw-strip">
          {[
            { icon: "users", n: totalStudents, label: "Students" },
            { icon: "flame", n: totalActive, label: "Active this week" },
            { icon: "results", n: `${avgScore}%`, label: "Class average" },
            { icon: "doubt", n: openDoubts.length, label: "Open doubts", href: `${basePrefix}/doubts` },
          ].map((x) => {
            const body = (
              <>
                <span className="tw-strip-ico"><Icon name={x.icon as IconName} size={18} /></span>
                <strong>{x.n}</strong>
                <span>{x.label}</span>
              </>
            );
            return (
              <li key={x.label}>
                {x.href ? <Link href={x.href}>{body}</Link> : <div>{body}</div>}
              </li>
            );
          })}
        </ul>
      </section>

      {error && (
        <p className="notice" role="alert">
          {error} <button type="button" className="tch-mini-link" onClick={reload}>Try again</button>
        </p>
      )}
      {!error && !loading && CLASSES.length === 0 && (
        <p className="notice">No students are registered yet, so there are no numbers to show. They appear as soon as students sign up and practise.</p>
      )}

      {live && (needStudents.length > 0 || weakTopics.length > 0) && (
        <section className="tch-sec tw-attn" aria-label="Needs attention">
          <div className="tw-attn-col">
            <h3>Not active in 7 days <small>{inactiveList.length}</small></h3>
            <ul>
              {inactiveList.slice(0, 5).map((x) => (
                <li key={x.id}>
                  <span>{x.name} <em>{className(x.classId)}</em></span>
                  <small>{x.daysSince === null ? "never" : `${x.daysSince}d ago`}</small>
                </li>
              ))}
              {inactiveList.length === 0 && <li className="tw-none">Everyone practised this week.</li>}
            </ul>
            <Link href={`${basePrefix}/announcements`} className="tch-mini-link">Send a reminder →</Link>
          </div>
          <div className="tw-attn-col">
            <h3>Scoring under 40% <small>{strugglingList.length}</small></h3>
            <ul>
              {strugglingList.slice(0, 5).map((x) => (
                <li key={x.id}>
                  <span>{x.name} <em>{className(x.classId)}</em></span>
                  <small>{x.avg}% avg</small>
                </li>
              ))}
              {strugglingList.length === 0 && <li className="tw-none">No one is below 40%.</li>}
            </ul>
            <Link href={`${basePrefix}/revision`} className="tch-mini-link">Upload revision sheet →</Link>
          </div>
        </section>
      )}

      {/* Tools: icon tiles, one line each */}
      <section className="tch-sec" aria-label="Classroom tools">
        <div className="tw-grid">
          {tools.map((t) => (
            <Link key={t.href} href={t.href} className="tw-tile" title={t.note}>
              <span className="tw-ico"><Icon name={t.icon} size={24} /></span>
              <span className="tw-name">{t.title}</span>
              {t.badge && <span className="tw-badge">{t.badge}</span>}
              {t.href.endsWith("/doubts") && openDoubts.length > 0 && (
                <span className="tw-count">{openDoubts.length}</span>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* Bottom Insights Grid: 2 columns on PC, stacks gracefully on Tablet & Mobile */}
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
                <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: "0.3rem" }}>
                  <strong>{w.chapter}</strong>
                  <span className="tch-class" style={{ margin: 0 }}>Class {className(w.classId)}</span>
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
