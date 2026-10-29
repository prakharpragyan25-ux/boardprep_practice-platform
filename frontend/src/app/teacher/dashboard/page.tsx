"use client";

import { useSession } from "@/components/session";
import { questions, subjects, tests } from "@/data/content";

export default function TeacherDashboard() {
  const session = useSession();
  return (
    <div className="stack">
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>Welcome, {session.displayName}</h1>
        <p>Question and test management arrives in the next milestone.</p>
      </div>
      <div className="grid2">
        <div className="card">
          <p className="label">Question bank</p>
          <h2>{questions.length} questions</h2>
          <p className="muted">Across {subjects.length} subjects. All are sample questions.</p>
        </div>
        <div className="card">
          <p className="label">Tests</p>
          <h2>{tests.length} tests</h2>
          <p className="muted">Mock and revision tests available to students.</p>
        </div>
      </div>
      <p className="notice">Class performance by topic will appear here once students submit tests to the database.</p>
    </div>
  );
}
