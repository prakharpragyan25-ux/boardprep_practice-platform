"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import CardDoodle from "@/components/CardDoodle";
import ClassNote from "@/components/ClassNote";
import MockFolders from "@/components/MockFolders";
import { useClassLevel } from "@/lib/useClassLevel";
import { loadAttempts } from "@/lib/store";
import { subjectById, testMarks, tests as sampleTests } from "@/data/content";
import { fetchMocks } from "@/lib/mocks";
import type { Attempt, Test } from "@/lib/types";

export default function TestList({ type }: { type: "mock" | "revision" }) {
  const session = useSession();
  const [classLevel] = useClassLevel();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [list, setList] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAttempts(loadAttempts(session.userId));
  }, [session.userId]);

  useEffect(() => {
    let active = true;
    fetchMocks({ classLevel, type })
      .then((data) => {
        if (!active) return;
        if (data.tests && data.tests.length > 0) {
          setList(data.tests);
        } else {
          setList(sampleTests.filter((t) => t.type === type && t.classLevel === classLevel));
        }
      })
      .catch(() => {
        if (!active) return;
        setList(sampleTests.filter((t) => t.type === type && t.classLevel === classLevel));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classLevel, type]);

  const noun = type === "mock" ? "Mock tests" : "Revision tests";

  if (loading) {
    return <div className="skeleton" style={{ height: 240 }} aria-busy="true" />;
  }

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
                  Class {t.classLevel}, {t.subjectName ?? subjectById(t.subjectId)?.name}
                </p>
                <h3>{t.title}</h3>
                <p className="muted">
                  {t.questionIds?.length ?? 0} questions, {t.totalMarks ?? testMarks(t)} marks, {t.durationMinutes} minutes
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