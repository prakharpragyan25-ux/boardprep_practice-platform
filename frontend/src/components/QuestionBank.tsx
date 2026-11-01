"use client";

import { useState } from "react";
import Link from "next/link";
import CardDoodle from "@/components/CardDoodle";
import Icon from "@/components/Icon";
import TestPreview from "@/components/TestPreview";
import { chapterName, subjects } from "@/data/content";
import { newId, saveTest } from "@/lib/catalog";
import { useCatalog } from "@/lib/useCatalog";
import { useClassLevel } from "@/lib/useClassLevel";
import type { Question } from "@/lib/types";

type Errors = { title?: string; duration?: string; pick?: string; marks?: string };

export default function QuestionBank() {
  const { questions, questionById } = useCatalog();
  const [classLevel, setClassLevel] = useClassLevel();
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [type, setType] = useState("");

  const [picked, setPicked] = useState<string[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("30");
  const [publish, setPublish] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState("");
  const [preview, setPreview] = useState(false);

  const classSubjects = subjects.filter((s) => s.classLevel === classLevel);
  const chapters = classSubjects.find((s) => s.id === subject)?.chapters ?? [];
  const list = questions.filter(
    (q) =>
      q.classLevel === classLevel &&
      (!subject || q.subjectId === subject) &&
      (!chapter || q.chapterId === chapter) &&
      (!type || q.type === type),
  );

  const pickedQs = picked.map(questionById).filter((q): q is Question => Boolean(q));
  const lockedSubject = pickedQs[0]?.subjectId;
  const valueOf = (q: Question) => marks[q.id] ?? String(q.marks);
  const total = pickedQs.reduce((sum, q) => sum + (parseInt(valueOf(q), 10) || 0), 0);

  function toggle(q: Question) {
    setSaved("");
    setNote("");
    if (picked.includes(q.id)) {
      setPicked(picked.filter((id) => id !== q.id));
      return;
    }
    if (lockedSubject && q.subjectId !== lockedSubject) {
      setNote("A test uses one subject. Remove the chosen questions to switch subject.");
      return;
    }
    setPicked([...picked, q.id]);
  }

  function save() {
    const next: Errors = {};
    if (!title.trim()) next.title = "Give the test a title.";
    const mins = parseInt(duration, 10);
    if (!(mins >= 1 && mins <= 180)) next.duration = "Enter minutes from 1 to 180.";
    if (pickedQs.length === 0) next.pick = "Choose at least one question.";
    const markMap: Record<string, number> = {};
    for (const q of pickedQs) {
      const m = parseInt(valueOf(q), 10);
      if (!(m >= 1 && m <= 20)) next.marks = "Marks must be from 1 to 20.";
      else markMap[q.id] = m;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const first = pickedQs[0];
    const ok = saveTest({
      id: newId("tt"),
      title: title.trim(),
      classLevel: first.classLevel,
      subjectId: first.subjectId,
      type: "mock",
      durationMinutes: mins,
      questionIds: pickedQs.map((q) => q.id),
      marks: markMap,
      published: publish,
    });
    if (!ok) {
      setErrors({ pick: "Could not save. Allow site data in your browser and try again." });
      return;
    }
    setSaved(`"${title.trim()}" saved${publish ? " and published to students" : " as a draft"}.`);
    setPicked([]);
    setMarks({});
    setTitle("");
  }

  return (
    <div className="stack" style={{ gap: "1.25rem" }}>
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Question bank</h1>
          <p style={{ margin: 0 }}>Tick questions to build a test. Changes are saved in this browser for now.</p>
        </div>
        <Link href="/teacher/questions/new" className="btn btn-primary">
          Add question
        </Link>
      </div>

      <div className="card filterbar" role="group" aria-label="Filter questions">
        <span className="funnel">
          <Icon name="funnel" size={20} />
          Filter
        </span>
        <label className="field">
          <span>Class</span>
          <select
            className="select"
            value={classLevel}
            onChange={(e) => {
              setClassLevel(Number(e.target.value) as 10 | 12);
              setSubject("");
              setChapter("");
            }}
          >
            <option value={10}>Class 10</option>
            <option value={12}>Class 12</option>
          </select>
        </label>
        <label className="field">
          <span>Subject</span>
          <select className="select" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); }}>
            <option value="">All subjects</option>
            {classSubjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Chapter</span>
          <select className="select" value={chapter} onChange={(e) => setChapter(e.target.value)} disabled={!subject}>
            <option value="">All chapters</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Type</span>
          <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="mcq">Multiple choice</option>
            <option value="short-answer">Short answer</option>
          </select>
        </label>
      </div>

      <div className="cols">
        <section className="card" aria-label="Questions">
          <p className="label" role="status">
            {list.length} {list.length === 1 ? "question" : "questions"}
          </p>
          {list.length === 0 ? (
            <div>
              <h3>No questions here yet</h3>
              <p className="muted">Try another chapter, or add a question for this class.</p>
            </div>
          ) : (
            <ul>
              {list.map((q) => {
                const checked = picked.includes(q.id);
                return (
                  <li key={q.id} className="qrow">
                    <input
                      type="checkbox"
                      className="check"
                      checked={checked}
                      onChange={() => toggle(q)}
                      aria-label={`Add to test: ${q.text}`}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ color: "var(--ink)" }}>{q.text}</div>
                      <div className="tagrow">
                        <span className="tag2">{chapterName(q.chapterId)}</span>
                        <span className="tag2 solid">{q.type === "mcq" ? "MCQ" : "Short answer"}</span>
                        <span className="tag2">{q.marks} {q.marks === 1 ? "mark" : "marks"}</span>
                        <span className={`tag2 ${q.sourceLabel === "teacher" ? "solid" : "dash"}`}>
                          {q.sourceLabel === "teacher" ? "Added by you" : "Sample"}
                        </span>
                      </div>
                    </div>
                    <Link href={`/teacher/questions/${q.id}/edit`} className="edit-link">
                      Edit
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="card tinted a-sand has-doodle builder" aria-label="Test builder">
          <CardDoodle name="clip" />
          <p className="label">Test builder</p>

          <label className="field">
            <span>Test title</span>
            <input
              className="input"
              value={title}
              placeholder="Maths mock test 3"
              onChange={(e) => { setTitle(e.target.value); setErrors({ ...errors, title: undefined }); setSaved(""); }}
              aria-invalid={errors.title ? true : undefined}
            />
            {errors.title && <p className="error">{errors.title}</p>}
          </label>
          <label className="field">
            <span>Duration in minutes</span>
            <input
              className="input"
              inputMode="numeric"
              value={duration}
              onChange={(e) => { setDuration(e.target.value.replace(/\D/g, "")); setErrors({ ...errors, duration: undefined }); }}
              aria-invalid={errors.duration ? true : undefined}
            />
            {errors.duration && <p className="error">{errors.duration}</p>}
          </label>

          <p className="label" style={{ marginTop: "0.5rem" }}>
            {pickedQs.length} {pickedQs.length === 1 ? "question" : "questions"} chosen
          </p>
          {pickedQs.length === 0 ? (
            <p className="muted">Tick questions on the left to add them here.</p>
          ) : (
            <ul>
              {pickedQs.map((q, i) => (
                <li key={q.id} className="chosen">
                  <span className="num">{i + 1}</span>
                  <span className="chosen-text">{q.text}</span>
                  <input
                    className="input mk"
                    inputMode="numeric"
                    value={valueOf(q)}
                    onChange={(e) => { setMarks({ ...marks, [q.id]: e.target.value.replace(/\D/g, "") }); setErrors({ ...errors, marks: undefined }); }}
                    aria-label={`Marks for question ${i + 1}`}
                  />
                  <button type="button" className="x" onClick={() => toggle(q)} aria-label={`Remove question ${i + 1}`}>
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {note && <p className="error">{note}</p>}
          {errors.pick && <p className="error">{errors.pick}</p>}
          {errors.marks && <p className="error">{errors.marks}</p>}

          <div className="list-row" style={{ borderTop: "1px solid var(--line)", marginTop: "0.5rem" }}>
            <span>Total marks</span>
            <strong style={{ color: "var(--ink)" }}>{total}</strong>
          </div>
          <label className="check-row">
            <input type="checkbox" className="check" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
            Publish to students now
          </label>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
            <button type="button" className="btn btn-ghost" disabled={pickedQs.length === 0} onClick={() => setPreview(true)}>
              Preview
            </button>
            <button type="button" className="btn btn-primary" onClick={save}>
              Save test
            </button>
          </div>
          {saved && (
            <p role="status" style={{ marginTop: "0.75rem", color: "var(--ink)" }}>
              {saved} <Link href="/teacher/tests">See all tests</Link>
            </p>
          )}
        </aside>
      </div>

      {preview && (
        <TestPreview
          title={title.trim()}
          durationMinutes={parseInt(duration, 10) || 0}
          questions={pickedQs.map((q) => ({ ...q, marks: parseInt(valueOf(q), 10) || q.marks }))}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}