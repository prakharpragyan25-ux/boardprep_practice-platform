"use client";

import { useState } from "react";
import Link from "next/link";
import TestPreview from "@/components/TestPreview";
import { subjectById } from "@/data/content";
import { deleteTest, setPublished, testQuestions, testTotalMarks, type CatalogTest } from "@/lib/catalog";
import { useCatalog } from "@/lib/useCatalog";

export default function TestsAdmin() {
  const { tests, questionById } = useCatalog();
  const [preview, setPreview] = useState<CatalogTest | null>(null);
  const [removing, setRemoving] = useState<CatalogTest | null>(null);

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Tests</h1>
          <p style={{ margin: 0 }}>Publish a test to show it to students, or unpublish it to hide it.</p>
        </div>
        <Link href="/teacher/questions" className="btn btn-primary">
          Build a test
        </Link>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <table className="dtable">
          <thead>
            <tr>
              <th>Test</th>
              <th>Class</th>
              <th>Questions</th>
              <th>Marks</th>
              <th>Minutes</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.id}>
                <td>
                  <strong style={{ color: "var(--ink)" }}>{t.title}</strong>
                  <br />
                  <span className="muted">{subjectById(t.subjectId)?.name}{t.custom ? ", built by you" : ", sample"}</span>
                </td>
                <td>{t.classLevel}</td>
                <td>{t.questionIds.length}</td>
                <td>{testTotalMarks(t, questionById)}</td>
                <td>{t.durationMinutes}</td>
                <td>
                  <span className={`pill ${t.published ? "" : "draft"}`}>{t.published ? "Published" : "Draft"}</span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-ghost small" onClick={() => setPreview(t)}>Preview</button>
                    <button type="button" className="btn btn-ghost small" onClick={() => setPublished(t.id, !t.published)}>
                      {t.published ? "Unpublish" : "Publish"}
                    </button>
                    {t.custom && (
                      <button type="button" className="btn btn-ghost small" onClick={() => setRemoving(t)}>Delete</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {preview && (
        <TestPreview
          title={preview.title}
          durationMinutes={preview.durationMinutes}
          questions={testQuestions(preview, questionById)}
          onClose={() => setPreview(null)}
        />
      )}

      {removing && (
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-labelledby="rm-title">
          <div className="card modal">
            <h2 id="rm-title">Delete this test?</h2>
            <p>"{removing.title}" is removed for students too. Results already saved stay in their history.</p>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setRemoving(null)}>Keep it</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  deleteTest(removing.id);
                  setRemoving(null);
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}