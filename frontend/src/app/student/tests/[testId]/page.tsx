"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import TestRunner from "@/components/TestRunner";
import { testById as sampleTestById } from "@/data/content";
import { fetchMockById } from "@/lib/mocks";
import type { Test } from "@/lib/types";

export default function TestPage() {
  const testId = useParams<{ testId: string }>()?.testId ?? "";
  const [test, setTest] = useState<Test | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!testId) return;
    fetchMockById(testId)
      .then((t) => setTest(t))
      .catch(() => {
        const sample = sampleTestById(testId);
        setTest(sample ?? null);
      })
      .finally(() => setLoading(false));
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
