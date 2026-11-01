"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { subjects } from "@/data/content";
import { deleteQuestion, newId, saveQuestion } from "@/lib/catalog";
import { useCatalog } from "@/lib/useCatalog";
import type { Question } from "@/lib/types";

type Errors = Record<string, string>;
const blank = ["", "", "", ""];

export default function QuestionForm({ questionId }: { questionId?: string }) {
  const router = useRouter();
  const { questionById, ready } = useCatalog();
  const existing = questionId ? questionById(questionId) : undefined;

  const [classLevel, setClassLevel] = useState<10 | 12>(10);
  const [subjectId, setSubjectId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [type, setType] = useState<"mcq" | "short-answer">("mcq");
  const [text, setText] = useState("");
  const [marks, setMarks] = useState("1");
  const [options, setOptions] = useState<string[]>(blank);
  const [correct, setCorrect] = useState(0);
  const [sampleAnswer, setSampleAnswer] = useState("");
  const [keywords, setKeywords] = useState("");
  const [explanation, setExplanation] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [loaded, setLoaded] = useState(!questionId);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (loaded || !ready) return;
    if (existing) {
      setClassLevel(existing.classLevel);
      setSubjectId(existing.subjectId);
      setChapterId(existing.chapterId);
      setType(existing.type);
      setText(existing.text);
      setMarks(String(existing.marks));
      setOptions(existing.options ? [...existing.options, ...blank].slice(0, 4) : blank);
      setCorrect(existing.correctOptionIndex ?? 0);
      setSampleAnswer(existing.sampleAnswer ?? "");
      setKeywords((existing.keywords ?? []).join(", "));
      setExplanation(existing.explanation ?? "");
    }
    setLoaded(true);
  }, [loaded, ready, existing]);

  if (questionId && !existing && ready) {
    return (
      <div className="card">
        <h2>Question not found</h2>
        <p className="muted">It may have been deleted.</p>
        <Link href="/teacher/questions" className="btn btn-ghost">
          Back to the question bank
        </Link>
      </div>
    );
  }
  if (!loaded) return <div className="skeleton" style={{ height: 300 }} aria-busy="true" />;

  const classSubjects = subjects.filter((s) => s.classLevel === classLevel);
  const chapters = classSubjects.find((s) => s.id === subjectId)?.chapters ?? [];
  const clear = (key: string) => setErrors((e) => ({ ...e, [key]: "" }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!text.trim()) next.text = "Write the question.";
    if (!subjectId) next.subjectId = "Choose a subject.";
    if (!chapterId) next.chapterId = "Choose a chapter.";
    const m = parseInt(marks, 10);
    if (!(m >= 1 && m <= 10)) next.marks = "Marks must be from 1 to 10.";
    const cleanOptions = options.map((o) => o.trim());
    if (type === "mcq" && cleanOptions.some((o) => o === "")) next.options = "Fill in all four options.";
    const kw = keywords.split(",").map((k) => k.trim()).filter(Boolean);
    if (type === "short-answer") {
      if (!sampleAnswer.trim()) next.sampleAnswer = "Write a sample answer.";
      if (kw.length === 0) next.keywords = "Add at least one keyword.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const q: Question = {
      id: existing?.id ?? newId("tq"),
      classLevel,
      subjectId,
      chapterId,
      type,
      text: text.trim(),
      marks: m,
      ...(type === "mcq"
        ? { options: cleanOptions, correctOptionIndex: correct }
        : { keywords: kw, sampleAnswer: sampleAnswer.trim() }),
      explanation: explanation.trim() || undefined,
      sourceLabel: existing?.sourceLabel ?? "teacher",
    };
    if (!saveQuestion(q)) {
      setErrors({ form: "Could not save. Allow site data in your browser and try again." });
      return;
    }
    router.push("/teacher/questions");
  }

  const canDelete = existing?.sourceLabel === "teacher";

  return (
    <form className="stack" style={{ maxWidth: 720 }} onSubmit={submit} noValidate>
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>{existing ? "Edit question" : "Add question"}</h1>
        {existing && existing.sourceLabel !== "teacher" && (
          <p className="notice">This is a sample question. Saving keeps your changed copy in this browser.</p>
        )}
      </div>

      <div className="card stack">
        <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <label className="field" style={{ margin: 0 }}>
            <span>Class</span>
            <select className="select" value={classLevel} onChange={(e) => { setClassLevel(Number(e.target.value) as 10 | 12); setSubjectId(""); setChapterId(""); }}>
              <option value={10}>Class 10</option>
              <option value={12}>Class 12</option>
            </select>
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Subject</span>
            <select className="select" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setChapterId(""); clear("subjectId"); }} aria-invalid={errors.subjectId ? true : undefined}>
              <option value="">Choose subject</option>
              {classSubjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {errors.subjectId && <p className="error">{errors.subjectId}</p>}
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Chapter</span>
            <select className="select" value={chapterId} onChange={(e) => { setChapterId(e.target.value); clear("chapterId"); }} disabled={!subjectId} aria-invalid={errors.chapterId ? true : undefined}>
              <option value="">Choose chapter</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {errors.chapterId && <p className="error">{errors.chapterId}</p>}
          </label>
        </div>

        <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <label className="field" style={{ margin: 0 }}>
            <span>Question type</span>
            <select className="select" value={type} onChange={(e) => setType(e.target.value as "mcq" | "short-answer")}>
              <option value="mcq">Multiple choice</option>
              <option value="short-answer">Short answer (checked by keywords)</option>
            </select>
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Marks</span>
            <input className="input" inputMode="numeric" value={marks} onChange={(e) => { setMarks(e.target.value.replace(/\D/g, "")); clear("marks"); }} aria-invalid={errors.marks ? true : undefined} />
            {errors.marks && <p className="error">{errors.marks}</p>}
          </label>
        </div>

        <label className="field" style={{ margin: 0 }}>
          <span>Question</span>
          <textarea className="textarea" value={text} onChange={(e) => { setText(e.target.value); clear("text"); }} aria-invalid={errors.text ? true : undefined} />
          {errors.text && <p className="error">{errors.text}</p>}
        </label>

        {type === "mcq" ? (
          <fieldset className="options-set">
            <legend>Options. Pick the correct one.</legend>
            {options.map((o, i) => (
              <div key={i} className="opt-row">
                <input type="radio" className="check" name="correct" checked={correct === i} onChange={() => setCorrect(i)} aria-label={`Option ${String.fromCharCode(65 + i)} is correct`} />
                <span className="opt-letter">{String.fromCharCode(65 + i)}</span>
                <input className="input" value={o} onChange={(e) => { setOptions(options.map((x, k) => (k === i ? e.target.value : x))); clear("options"); }} aria-label={`Option ${String.fromCharCode(65 + i)}`} />
              </div>
            ))}
            {errors.options && <p className="error">{errors.options}</p>}
          </fieldset>
        ) : (
          <>
            <label className="field" style={{ margin: 0 }}>
              <span>Sample answer</span>
              <textarea className="textarea" value={sampleAnswer} onChange={(e) => { setSampleAnswer(e.target.value); clear("sampleAnswer"); }} aria-invalid={errors.sampleAnswer ? true : undefined} />
              {errors.sampleAnswer && <p className="error">{errors.sampleAnswer}</p>}
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span>Keywords (separate with commas)</span>
              <input className="input" value={keywords} placeholder="angle of incidence, angle of reflection" onChange={(e) => { setKeywords(e.target.value); clear("keywords"); }} aria-invalid={errors.keywords ? true : undefined} />
              <span className="muted" style={{ fontWeight: 400, marginTop: "0.3rem" }}>
                A student answer needs every keyword to score. This is a simple check, not real assessment.
              </span>
              {errors.keywords && <p className="error">{errors.keywords}</p>}
            </label>
          </>
        )}

        <label className="field" style={{ margin: 0 }}>
          <span>Explanation (optional)</span>
          <textarea className="textarea" value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </label>

        {errors.form && <p className="error">{errors.form}</p>}
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-primary">
            {existing ? "Save changes" : "Add question"}
          </button>
          <Link href="/teacher/questions" className="btn btn-ghost">
            Cancel
          </Link>
          {canDelete && (
            <button type="button" className="btn btn-ghost" style={{ marginLeft: "auto" }} onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
        </div>
      </div>

      {confirmDelete && existing && (
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-labelledby="del-title">
          <div className="card modal">
            <h2 id="del-title">Delete this question?</h2>
            <p>It is also removed from any test that uses it. This cannot be undone.</p>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  deleteQuestion(existing.id);
                  router.push("/teacher/questions");
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}