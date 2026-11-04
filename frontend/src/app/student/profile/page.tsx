"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import ClassSwitch from "@/components/ClassSwitch";
import StreetToggle from "@/components/StreetToggle";
import LiteToggle from "@/components/LiteToggle";
import CountUp from "@/components/reactbits/CountUp/CountUp";
import { useClassLevel } from "@/lib/useClassLevel";
import { loadAttempts } from "@/lib/store";
import { averageOf, streakOf, xpOf } from "@/lib/stats";
import type { Attempt } from "@/lib/types";

export default function ProfilePage() {
  const session = useSession();
  const [classLevel, setClassLevel] = useClassLevel();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    setAttempts(loadAttempts(session.userId));
  }, [session.userId]);

  const average = attempts ? averageOf(attempts) : null;
  const rows: [string, React.ReactNode][] = [
    ["Name", session.displayName],
    ["Email", session.email],
    ...(session.regNo ? [["School reg no.", session.regNo] as [string, React.ReactNode]] : []),
    ...(session.admin ? [["Account", "Admin"] as [string, React.ReactNode]] : []),
    ["Tests taken", attempts ? <CountUp key="t" to={attempts.length} duration={1} trigger="load" /> : "..."],
    ["Average score", average === null ? "No tests yet" : <><CountUp key="a" to={average} duration={1} trigger="load" /> percent</>],
    ["Streak", attempts ? <><CountUp key="s" to={streakOf(attempts)} duration={1} trigger="load" /> days</> : "..."],
    ["XP", attempts ? <CountUp key="x" to={xpOf(attempts)} duration={1} trigger="load" /> : "..."],
  ];

  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <div className="profile-head">
        <img className="profile-avatar" src="/avatar-default.webp" width={200} height={200} alt="" />
        <h1 style={{ fontSize: "1.8rem", margin: 0 }}>Profile</h1>
      </div>
      <section className="card tinted a-sand rb-hl" aria-label="Your class">
        <p className="label">Your class</p>
        <div className="row-between" style={{ marginTop: "0.4rem" }}>
          <h2 style={{ margin: 0 }}>Class {classLevel}</h2>
          <ClassSwitch value={classLevel} onChange={setClassLevel} />
        </div>
        <p className="muted" style={{ margin: "0.6rem 0 0" }}>
          {attempts === null
            ? "Loading your results"
            : average === null
              ? "Take a test to see your average here."
              : `Average score ${average} percent across ${attempts.length} ${attempts.length === 1 ? "test" : "tests"}`}
        </p>
      </section>
      <section className="card" aria-label="Appearance">
        <StreetToggle />
        <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "0.9rem 0" }} />
        <LiteToggle />
      </section>
      <ul className="card">
        {rows.map(([k, v]) => (
          <li key={k} className="list-row">
            <span className="muted">{k}</span>
            <strong style={{ color: "var(--ink)" }}>{v}</strong>
          </li>
        ))}
      </ul>
      <p className="muted">Your results are stored in this browser for now.</p>
      <Link href="/student/results" className="btn btn-ghost" style={{ alignSelf: "flex-start" }}>
        See my results
      </Link>
    </div>
  );
}