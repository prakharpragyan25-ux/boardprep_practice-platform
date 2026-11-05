"use client";

import "@/styles/student-dashboard.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import QuestionRibbon from "@/components/QuestionRibbon";
import Icon, { type IconName } from "@/components/Icon";
import StatOrb from "@/components/StatOrb";
import SplitText from "@/components/reactbits/SplitText/SplitText";
import OfferFrame from "@/components/OfferFrame";
import GlareHover from "@/components/reactbits/GlareHover/GlareHover";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import TextType from "@/components/reactbits/TextType/TextType";
import { useDashboardIntro } from "@/components/useDashboardIntro";
import CardDoodle, { type DoodleName } from "@/components/CardDoodle";
import { useClassLevel } from "@/lib/useClassLevel";
import { loadAttempts } from "@/lib/store";
import { REVISION_THRESHOLD } from "@/lib/scoring";
import { streakOf, xpOf } from "@/lib/stats";
import { chapterName, testById } from "@/data/content";
import type { Attempt } from "@/lib/types";

const barClass = (pct: number) => (pct >= 75 ? "" : pct >= REVISION_THRESHOLD ? "blue" : "copper");

type Tone = "emerald" | "blue" | "sand" | "copper";

const offerings: { href: string; label: string; note: string; icon: IconName; tone: Tone; doodle: DoodleName }[] = [
  { href: "/student/pyqs", label: "Previous-year papers", note: "Original CBSE PDFs", icon: "questions", tone: "emerald", doodle: "book" },
  { href: "/student/mock-tests", label: "Mock tests", note: "Full timed papers", icon: "mock", tone: "blue", doodle: "clip" },
  { href: "/student/revision", label: "Revision", note: "Cheat sheets and short videos", icon: "revision", tone: "sand", doodle: "bulb" },
  { href: "/student/results", label: "My results", note: "Every test you took", icon: "results", tone: "copper", doodle: "chart" },
];

const learn: typeof offerings = [
  { href: "/student/doubts", label: "Doubts", note: "Write what you could not understand", icon: "doubt", tone: "sand", doodle: "pencil" },
  { href: "/student/ai-chat", label: "Ask AI", note: "Questions from your syllabus", icon: "ai", tone: "emerald", doodle: "atom" },
  { href: "/student/books", label: "Digital books", note: "Read your books on screen", icon: "book", tone: "blue", doodle: "book" },
];

/* One row of linked boxes. Each box is a ReactBits Glare Hover card. */
function OfferGrid({ items, three }: { items: typeof offerings; three?: boolean }) {
  return (
    <div className={`sd-offers${three ? " three" : ""}`}>
      {items.map((o) => (
        <OfferFrame key={o.label}>
        <GlareHover className="rb-box" width="100%" height="100%" background="transparent" borderColor="transparent" borderRadius="12px" glareColor="#f6e7d6" glareOpacity={0.22}>
          <Link href={o.href} className={`offer tinted a-${o.tone} has-doodle`} style={{ width: "100%", height: "100%" }}>
            <CardDoodle name={o.doodle} />
            <span className="offer-ico"><Icon name={o.icon} /></span>
            <span>
              <strong>{o.label}</strong>
              <small>{o.note}</small>
            </span>
            <span className="chev"><Icon name="chevron" size={18} /></span>
          </Link>
        </GlareHover>
        </OfferFrame>
      ))}
    </div>
  );
}

export default function StudyPage() {
  const session = useSession();
  const [classLevel] = useClassLevel();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useDashboardIntro(rootRef);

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

  const loading = attempts === null;
  const weak = topics.filter((t) => t.percentage < REVISION_THRESHOLD);
  const streak = attempts ? streakOf(attempts) : 0;

  return (
    <div className="stack sd" ref={rootRef}>
      <header className="sd-head">
        <div>
          <SplitText text="Study" tag="h1" className="sd-title" splitType="chars" effect="rise" trigger="load" />
          <TextType as="p" className="muted sd-sub" text="Pick a practice area, or take today's question on the ribbon." typingSpeed={22} initialDelay={500} showCursor={false} loop={false} />
        </div>
        <div className="stats" aria-label="Your progress" aria-busy={loading}>
          {loading ? (
            <>
              <span className="orb orb-streak skeleton" aria-hidden="true" />
              <span className="orb orb-xp skeleton" aria-hidden="true" />
            </>
          ) : (
            <>
              <StatOrb tone="streak" value={streak} tip={`${streak} day streak. Days in a row with a test.`}>
                <Icon name="flame" size={18} />
              </StatOrb>
              <StatOrb tone="xp" value={xpOf(attempts)} tip={`${xpOf(attempts)} XP. 10 points for every mark earned.`}>
                <span className="orb-xp-l">XP</span>
              </StatOrb>
            </>
          )}
        </div>
      </header>

      <QuestionRibbon userId={session.userId} classLevel={classLevel} />

      <section aria-labelledby="practice-title">
        <h2 id="practice-title">Practice</h2>
        <OfferGrid items={offerings} />
      </section>

      <section aria-labelledby="learn-title">
        <h2 id="learn-title">Learn and ask</h2>
        <OfferGrid items={learn} three />
      </section>

      <div className="grid2 sd-grid">
        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-blue has-doodle" aria-labelledby="sd-topics">
            <CardDoodle name="atom" />
            <div className="sd-card-head">
              <p className="label" id="sd-topics">Topic performance</p>
            </div>
            {loading ? (
              <div className="skeleton sd-skel-block" aria-busy="true" aria-label="Loading topic scores" />
            ) : topics.length === 0 ? (
              <div className="sd-empty">
                <p className="muted">No results yet. Your topic scores appear after your first test.</p>
                <Link href="/student/mock-tests" className="btn btn-ghost">Take a mock test</Link>
              </div>
            ) : (
              <>
                <ul className="sd-topics">
                  {topics.map((t) => (
                    <li key={t.chapterId}>
                      <div className="sd-topic-head">
                        <span className="sd-topic-name">
                          {t.name}
                          {t.percentage < REVISION_THRESHOLD && <span className="sd-flag">Needs revision</span>}
                        </span>
                        <strong className="sd-topic-val">{t.percentage}%</strong>
                      </div>
                      <div className={`bar ${barClass(t.percentage)}`} role="img" aria-label={`${t.name}: ${t.percentage} percent`}>
                        <div style={{ width: `${t.percentage}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="muted sd-note">Orange bars are under {REVISION_THRESHOLD} percent.</p>
              </>
            )}
          </section>
        </AnimatedContent>

        <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-copper has-doodle" aria-labelledby="sd-revise">
            <CardDoodle name="target" />
            <div className="sd-card-head">
              <p className="label" id="sd-revise">Recommended revision</p>
            </div>
            {loading ? (
              <div className="skeleton sd-skel-block" style={{ height: 70 }} aria-busy="true" aria-label="Loading revision picks" />
            ) : weak.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                {attempts.length === 0 ? "Take a test and your weak topics will show up here." : "No weak topics right now. Keep practising."}
              </p>
            ) : (
              <ul className="sd-list">
                {weak.slice(0, 4).map((t) => (
                  <li key={t.chapterId}>
                    <Link href={`/student/revision?chapter=${t.chapterId}`}>{t.name}</Link>
                    <span className="sd-score" style={{ color: "var(--copper)" }}>{t.percentage}%</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </AnimatedContent>
      </div>

      <AnimatedContent className="rb-scroll" distance={48} duration={0.8} ease="power3.out" threshold={0.12}>
          <section className="card tinted a-emerald has-doodle" aria-labelledby="sd-recent">
          <CardDoodle name="wave" />
          <div className="sd-card-head">
            <p className="label" id="sd-recent">Recent activity</p>
          </div>
          {loading ? (
            <div className="skeleton sd-skel-block" style={{ height: 70 }} aria-busy="true" aria-label="Loading recent activity" />
          ) : attempts.length === 0 ? (
            <div className="sd-empty">
              <p className="muted">Nothing yet. Your test attempts will be listed here.</p>
              <Link href="/student/mock-tests" className="btn btn-ghost">Browse mock tests</Link>
            </div>
          ) : (
            <ul className="sd-list">
              {attempts.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <Link href={`/student/results/${a.id}`}>{testById(a.testId)?.title ?? a.testId}</Link>
                  <span className="sd-score">
                    {a.result.earned} of {a.result.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        </AnimatedContent>
    </div>
  );
}