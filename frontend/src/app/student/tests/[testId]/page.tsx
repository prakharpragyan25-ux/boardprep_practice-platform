"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import TestRunner from "@/components/TestRunner";
import { useCatalog } from "@/lib/useCatalog";

export default function TestPage() {
  const testId = useParams<{ testId: string }>()?.testId ?? "";
  const { testById, ready } = useCatalog();
  const test = testById(testId);

  if (!test && !ready) {
    return <div className="skeleton" style={{ height: 240 }} aria-busy="true" />;
  }
  if (!test || !test.published) {
    return (
      <div className="card">
        <h2>Test not found</h2>
        <p className="muted">This test does not exist or is not published yet. Pick one from the list.</p>
        <Link href="/student/mock-tests" className="btn btn-ghost">
          Back to mock tests
        </Link>
      </div>
    );
  }
  return <TestRunner test={test} />;
}