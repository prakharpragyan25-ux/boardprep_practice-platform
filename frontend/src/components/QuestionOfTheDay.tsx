"use client";

import { useState } from "react";
import { chapterName, questions } from "@/data/content";

// One fixed question per calendar day, taken from the MCQs.
function todaysQuestion() {
  const mcqs = questions.filter((q) => q.type === "mcq");
  const day = Math.floor(Date.now() / 86_400_000);
  return mcqs[day % mcqs.length];
}

export default function QuestionOfTheDay() {
  const q = todaysQuestion();
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = picked === q.correctOptionIndex;

  return (
    <div className="card">
      <p className="label">Question of the day</p>
      <p style={{ color: "var(--ink)", marginBottom: "0.2rem" }}>{q.text}</p>
      <p className="muted">
        {chapterName(q.chapterId)}, {q.marks} {q.marks === 1 ? "mark" : "marks"} <span className="tag">Sample</span>
      </p>

      {q.options?.map((o, i) => {
        const state = checked ? (i === q.correctOptionIndex ? "good" : i === picked ? "bad" : "") : "";
        return (
          <button
            key={o}
            type="button"
            className={`option ${state}`}
            aria-pressed={picked === i}
            disabled={checked}
            onClick={() => setPicked(i)}
          >
            <span>{String.fromCharCode(65 + i)}.</span>
            <span>{o}</span>
            {checked && i === q.correctOptionIndex && <strong style={{ marginLeft: "auto" }}>Correct</strong>}
            {checked && i === picked && i !== q.correctOptionIndex && (
              <strong style={{ marginLeft: "auto", color: "var(--copper)" }}>Wrong</strong>
            )}
          </button>
        );
      })}

      {!checked ? (
        <button
          className="btn btn-ghost"
          style={{ marginTop: "0.9rem" }}
          disabled={picked === null}
          onClick={() => setChecked(true)}
        >
          Check answer
        </button>
      ) : (
        <p style={{ marginTop: "0.9rem" }} role="status">
          <strong style={{ color: correct ? "var(--emerald)" : "var(--copper)" }}>
            {correct ? "Correct." : "Not quite."}
          </strong>{" "}
          {q.explanation}
        </p>
      )}
    </div>
  );
}
