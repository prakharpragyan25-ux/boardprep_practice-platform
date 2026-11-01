"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import TestRunner from "@/components/TestRunner";
import { testById } from "@/data/content";

export default function TestPage() {
  const testId = useParams<{ testId: string }>()?.testId ?? "";
  const test = testById(testId);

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
