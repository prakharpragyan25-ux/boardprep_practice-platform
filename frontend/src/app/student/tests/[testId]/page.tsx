"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import TestRunner from "@/components/TestRunner";
import { fetchMockById, getInitialMockById } from "@/lib/mocks";
import type { Test } from "@/lib/types";

export default function TestPage() {
  const testId = useParams<{ testId: string }>()?.testId ?? "";
  const [test, setTest] = useState<Test | null>(() =>
    testId ? getInitialMockById(testId) : null
  );
  const [loading, setLoading] = useState<boolean>(() =>
    testId ? getInitialMockById(testId) === null : false
  );

  useEffect(() => {
    if (!testId) {
      setLoading(false);
      return;
    }
    const initial = getInitialMockById(testId);
    if (initial) {
      setTest(initial);
      setLoading(false);
    }
    let active = true;
    fetchMockById(testId, (synced) => {
      if (active) setTest(synced);
    })
      .then((t) => {
        if (active) setTest(t);
      })
      .catch(() => {
        if (active && !initial) setTest(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [testId]);

  if (loading) {
    return <div className="skeleton" style={{ height: 260 }} aria-busy="true" />;
  }

  if (!test) {
    return (
      <div className="card">
        <h2>Test not found</h2>
        <p className="muted">This test does not exist. Pick one from the list.</p>
        <Link href="/student/mock-tests" className="btn btn-ghost">
          Back to mock tests
        </Link>
      </div>
    );
  }
  return <TestRunner test={test} />;
}
