"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import ClassSwitch from "@/components/ClassSwitch";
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
  const rows: [string, string][] = [
    ["Name", session.displayName],
    ["Email", session.email],
    ["Tests taken", attempts ? String(attempts.length) : "..."],
    ["Average score", average === null ? "No tests yet" : `${average} percent`],
    ["Streak", attempts ? `${streakOf(attempts)} days` : "..."],
    ["XP", attempts ? String(xpOf(attempts)) : "..."],
  ];

  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: "1.8rem" }}>Profile</h1>
      <section className="card tinted a-sand" aria-label="Your class">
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
      <ul className="card">
        {rows.map(([k, v]) => (
          <li key={k} className="list-row">
            <span className="muted">{k}</span>
            <strong style={{ color: "var(--ink)" }}>{v}</strong>
          </li>
        ))}
      </ul>
      <p className="muted">Demo account. Your results are stored in this browser only.</p>
      <Link href="/student/results" className="btn btn-ghost" style={{ alignSelf: "flex-start" }}>
        See my results
      </Link>
    </div>
  );
}