"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session";
import { loadAttempts } from "@/lib/store";
import { testById } from "@/data/content";
import { findTestTitleById } from "@/lib/mocks";
import type { Attempt } from "@/lib/types";

export default function ResultsListPage() {
  const session = useSession();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    setAttempts(loadAttempts(session.userId));
  }, [session.userId]);

  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>My results</h1>
        <p>Every test you have submitted in this browser, newest first.</p>
      </div>

      {attempts === null ? (
        <div className="skeleton" style={{ height: 160 }} aria-busy="true" />
      ) : attempts.length === 0 ? (
        <div className="card">
          <h3>No results yet</h3>
          <p className="muted">Take a mock test and your result will be saved here.</p>
          <Link href="/student/mock-tests" className="btn btn-primary">
            Browse mock tests
          </Link>
        </div>
      ) : (
        <ul className="card">
          {attempts.map((a) => {
            const title = a.testTitle ?? findTestTitleById(a.testId) ?? testById(a.testId)?.title ?? a.testId;
            return (
              <li key={a.id} className="list-row" style={{ alignItems: "center" }}>
                <span>
                  <Link href={`/student/results/${a.id}`} style={{ fontWeight: 600 }}>
                    {title}
                  </Link>
                  <br />
                  <span className="muted">{new Date(a.submittedAt).toLocaleString()}</span>
                </span>
                <span style={{ textAlign: "right" }}>
                  <strong style={{ color: "var(--ink)" }}>
                    {a.result.earned} of {a.result.total}
                  </strong>
                  <br />
                  <span className="muted">{a.result.percentage} percent</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}