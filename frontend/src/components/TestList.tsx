"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import CardDoodle from "@/components/CardDoodle";
import ClassNote from "@/components/ClassNote";
import MockFolders from "@/components/MockFolders";
import { useClassLevel } from "@/lib/useClassLevel";
import { loadAttempts } from "@/lib/store";
import { subjectById, testMarks, tests } from "@/data/content";
import type { Attempt } from "@/lib/types";

export default function TestList({ type }: { type: "mock" | "revision" }) {
  const session = useSession();
  const [classLevel] = useClassLevel();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    setAttempts(loadAttempts(session.userId));
  }, [session.userId]);

  const list = tests.filter((t) => t.type === type && t.classLevel === classLevel);
  const noun = type === "mock" ? "Mock tests" : "Revision tests";

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>{noun}</h1>
          <p style={{ margin: 0 }}>
            {type === "mock"
              ? "Full timed papers. Take one in one sitting, like the real exam."
              : "Short tests on a single chapter. Good for a quick check."}
          </p>
          <ClassNote classLevel={classLevel} />
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <h3>No {noun.toLowerCase()} for Class {classLevel} yet</h3>
          <p className="muted">New tests will appear here once they are added.</p>
        </div>
      ) : type === "mock" ? (
        <>
          <p className="muted" style={{ margin: 0 }}>Tap a folder, then tap a test to start it.</p>
          <MockFolders tests={list} attempts={attempts} />
        </>
      ) : (
        <ul className="grid2">
          {list.map((t) => {
            const last = attempts?.find((a) => a.testId === t.id);
            return (
              <li key={t.id} className={`card tinted has-doodle a-sand`}>
                <CardDoodle name="bulb" />
                <p className="label">
                  Class {t.classLevel}, {subjectById(t.subjectId)?.name}
                </p>
                <h3>{t.title}</h3>
                <p className="muted">
                  {t.questionIds.length} questions, {testMarks(t)} marks, {t.durationMinutes} minutes
                </p>
                {last && (
                  <p className="muted">
                    Last score: {last.result.earned} of {last.result.total} ({last.result.percentage} percent)
                  </p>
                )}
                <Link href={`/student/tests/${t.id}`} className="btn btn-primary" style={{ marginTop: "0.5rem" }}>
                  {last ? "Try again" : "Start test"}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}