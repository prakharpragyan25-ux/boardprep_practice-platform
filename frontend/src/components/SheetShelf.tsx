"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import "@/styles/folders.css";
import { subjects as contentSubjects } from "@/data/content";
import { REVISION_SHEETS, type ChapterRevisionSheet } from "@/data/revisionSheets";
import { gsap, prefersReducedMotion } from "@/lib/fx";
import type { RevisionItem } from "@/lib/revision";
import { getRevisionPdfSignedUrl } from "@/lib/revisionClient";

type SectionFilter = "all" | "formulas" | "questions" | "concepts" | "table";

/* Cheat sheets and short videos as a shelf: subject tabs on top, a sliding row of note cards below,
   and an interactive chapter revision sheet viewer showing Formula Cards, Important Questions (with solutions),
   Must-Know Concepts, and a Printable PDF link. Strictly scoped to the student's current classLevel (10 or 12). */
export default function SheetShelf({
  items,
  classLevel,
  kind,
  selectedChapter,
  onSelectChapter,
}: {
  items: RevisionItem[];
  classLevel: 10 | 12;
  kind: "sheets" | "videos";
  selectedChapter?: string;
  onSelectChapter?: (chapterSlug: string) => void;
}) {
  // Strictly include ONLY revision sheets and subjects belonging to the student's current class (10 or 12)
  const classSheets = REVISION_SHEETS.filter((s) => s.classLevel === classLevel);
  const classItems = items.filter((i) => i.classLevel === classLevel);

  const names = new Set<string>(
    contentSubjects.filter((s) => s.classLevel === classLevel).map((s) => s.name)
  );
  classSheets.forEach((s) => names.add(s.subjectName));
  classItems.forEach((i) => names.add(i.subject));
  const subjects = [...names].sort((a, b) => a.localeCompare(b));

  const matchedSheetForSelected = selectedChapter
    ? classSheets.find((s) => s.chapterSlug === selectedChapter)
    : undefined;

  const firstWithItems =
    matchedSheetForSelected?.subjectName ??
    subjects.find(
      (n) =>
        classSheets.some((s) => s.subjectName === n) ||
        classItems.some((i) => i.subject === n)
    ) ??
    subjects[0] ??
    "";

  const [subject, setSubject] = useState(firstWithItems);
  const [activeSlug, setActiveSlug] = useState<string>(
    matchedSheetForSelected?.chapterSlug ??
      classSheets.find((s) => s.subjectName === firstWithItems)?.chapterSlug ??
      ""
  );
  const [secFilter, setSecFilter] = useState<SectionFilter>("all");
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [openingPdf, setOpeningPdf] = useState(false);

  async function handleOpenPdf(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (!currentSheet) return;

    e.preventDefault();
    setOpeningPdf(true);

    const redirectFallback = `/api/revision/pdf?chapter=${encodeURIComponent(
      currentSheet.chapterSlug
    )}&class=${currentSheet.classLevel}&subject=${encodeURIComponent(
      currentSheet.subjectSlug
    )}`;

    try {
      const url = await getRevisionPdfSignedUrl({
        chapterSlug: currentSheet.chapterSlug,
        classLevel: currentSheet.classLevel,
        subjectSlug: currentSheet.subjectSlug,
        pdfUrl: currentSheet.pdfUrl,
      });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      window.open(redirectFallback, "_blank", "noopener,noreferrer");
    } finally {
      setOpeningPdf(false);
    }
  }
  const rail = useRef<HTMLUListElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  // Keep subject & active chapter strictly within the student's current classLevel (10 or 12)
  useEffect(() => {
    if (selectedChapter) {
      const target = classSheets.find((s) => s.chapterSlug === selectedChapter);
      if (target) {
        setSubject(target.subjectName);
        setActiveSlug(target.chapterSlug);
        return;
      }
    }
    const validSubject = subjects.includes(subject) ? subject : firstWithItems;
    if (validSubject !== subject) setSubject(validSubject);
    const firstChap = classSheets.find((s) => s.subjectName === validSubject);
    if (
      firstChap &&
      (!activeSlug ||
        !classSheets.some(
          (s) => s.chapterSlug === activeSlug && s.subjectName === validSubject
        ))
    ) {
      setActiveSlug(firstChap.chapterSlug);
    }
  }, [classLevel, selectedChapter, firstWithItems]);

  const activeSubject = subjects.includes(subject) ? subject : firstWithItems;

  // Build cards strictly for the active subject in the student's class
  const subjectSheets = classSheets.filter(
    (s) => s.classLevel === classLevel && s.subjectName === activeSubject
  );
  const videoCards = classItems
    .filter((i) => i.classLevel === classLevel && i.subject === activeSubject)
    .sort((a, b) => a.chapter.localeCompare(b.chapter));

  const currentSheet: ChapterRevisionSheet | undefined =
    subjectSheets.find((s) => s.chapterSlug === activeSlug) ?? subjectSheets[0];

  useEffect(() => {
    const list = rail.current;
    if (!list || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from(list.children, {
        x: 40,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, list);
    return () => ctx.revert();
  }, [activeSubject, kind, classLevel]);

  function handlePickSubject(subName: string) {
    setSubject(subName);
    const firstChap = classSheets.find(
      (s) => s.classLevel === classLevel && s.subjectName === subName
    );
    if (firstChap) {
      setActiveSlug(firstChap.chapterSlug);
      onSelectChapter?.(firstChap.chapterSlug);
    }
  }

  function handlePickChapter(slug: string) {
    setActiveSlug(slug);
    onSelectChapter?.(slug);
    setTimeout(() => {
      sheetRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  }

  function toggleSolution(key: string) {
    setOpenSolutions((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleAllSolutions(sheet: ChapterRevisionSheet, show: boolean) {
    const next: Record<string, boolean> = { ...openSolutions };
    sheet.importantQuestions.forEach((_, idx) => {
      next[`${sheet.chapterSlug}-${idx}`] = show;
    });
    setOpenSolutions(next);
  }

  if (subjects.length === 0) return null;
  const noun = kind === "sheets" ? "cheat sheets" : "short videos";

  return (
    <section aria-label={`Class ${classLevel} ${noun}`} className="stack" style={{ gap: "1.1rem" }}>
      {/* Subject Tabs (Strictly for the student's current classLevel) */}
      <div className="shelf-tabs" role="tablist" aria-label={`Class ${classLevel} Subjects`}>
        {subjects.map((n) => {
          const countForSub =
            kind === "sheets"
              ? classSheets.filter((s) => s.subjectName === n).length
              : classItems.filter((i) => i.subject === n).length;
          return (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={n === activeSubject}
              className={`shelf-tab${n === activeSubject ? " on" : ""}`}
              onClick={() => handlePickSubject(n)}
            >
              {n} ({countForSub})
            </button>
          );
        })}
      </div>

      {/* Horizontal Chapter Note Cards Rail */}
      {kind === "sheets" ? (
        <ul className="shelf-rail" ref={rail}>
          {subjectSheets.length === 0 ? (
            <li>
              <div className="note-card empty">
                <strong>Nothing added yet</strong>
                <small>
                  No Class {classLevel} {noun} for {activeSubject} yet.
                </small>
              </div>
            </li>
          ) : (
            subjectSheets.map((s) => {
              const isSelected = currentSheet?.chapterSlug === s.chapterSlug;
              return (
                <li key={s.chapterSlug}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    className={`note-card${isSelected ? " active" : ""}`}
                    onClick={() => handlePickChapter(s.chapterSlug)}
                  >
                    <span>
                      <strong>{s.chapterName}</strong>
                      <br />
                      <small>
                        Class {s.classLevel} • {s.formulas.length} formulas •{" "}
                        {s.importantQuestions.length} imp. Qs
                      </small>
                    </span>
                    <span className="note-go">{isSelected ? "Viewing ↓" : "Revise →"}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : (
        <ul className="shelf-rail" ref={rail}>
          {videoCards.length === 0 ? (
            <li>
              <div className="note-card empty">
                <strong>Nothing added yet</strong>
                <small>
                  No Class {classLevel} {noun} for {activeSubject} yet.
                </small>
              </div>
            </li>
          ) : (
            videoCards.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  className="note-card video"
                  onClick={() => window.open(i.url, "_blank", "noopener,noreferrer")}
                >
                  <span>
                    <strong>{i.title || i.chapter}</strong>
                    <br />
                    <small>Class {i.classLevel} • Short video</small>
                  </span>
                  <span className="note-go">Play →</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      {/* Interactive Revision Sheet View (Strictly verified to match classLevel) */}
      {kind === "sheets" && currentSheet && currentSheet.classLevel === classLevel && (
        <article
          ref={sheetRef}
          className="card tinted a-sand rev-sheet"
          aria-label={`Class ${currentSheet.classLevel} ${currentSheet.chapterName} revision sheet`}
        >
          <header className="rev-head">
            <div style={{ flex: "1 1 320px" }}>
              <div className="rev-badges">
                <span className="rev-badge">Class {currentSheet.classLevel}</span>
                <span className="rev-badge sage">{currentSheet.subjectName}</span>
                <span className="rev-badge">
                  {currentSheet.formulas.length} Formulas &amp; Rules
                </span>
                <span className="rev-badge">
                  {currentSheet.importantQuestions.length} Important Questions
                </span>
              </div>
              <h2 className="rev-title">{currentSheet.chapterName}</h2>
              <p className="rev-sub">{currentSheet.subtitle}</p>
            </div>

            <div className="rev-head-actions">
              <a
                href={`/api/revision/pdf?chapter=${encodeURIComponent(
                  currentSheet.chapterSlug
                )}&class=${currentSheet.classLevel}&subject=${encodeURIComponent(
                  currentSheet.subjectSlug
                )}`}
                onClick={handleOpenPdf}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
                aria-label={`Open Class ${currentSheet.classLevel} ${currentSheet.chapterName} PDF`}
              >
                {openingPdf ? "Opening PDF..." : "Open PDF ↗"}
              </a>
              <Link
                href={`/student/revision/view?chapter=${encodeURIComponent(
                  currentSheet.chapterSlug
                )}&class=${currentSheet.classLevel}&subject=${encodeURIComponent(
                  currentSheet.subjectSlug
                )}`}
                className="btn btn-ghost"
              >
                View on screen
              </Link>
              <Link
                href={`/student/ai-chat?q=${encodeURIComponent(
                  `Give me a quick revision quiz on Class ${currentSheet.classLevel} ${currentSheet.subjectName} chapter ${currentSheet.chapterName}`
                )}`}
                className="btn btn-ghost"
              >
                Quiz me with AI
              </Link>
            </div>
          </header>

          <p className="rev-overview">{currentSheet.overview}</p>

          {/* Section Filter Pills */}
          <div className="rev-nav" role="group" aria-label="Sheet sections">
            {(
              [
                ["all", "All sections"],
                ["formulas", `Formulas & Laws (${currentSheet.formulas.length})`],
                ["questions", `Important Questions (${currentSheet.importantQuestions.length})`],
                ["concepts", `Key Concepts (${currentSheet.keyPoints.length})`],
                ["table", "Quick-Reference Table"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`rev-tab${secFilter === key ? " on" : ""}`}
                aria-pressed={secFilter === key}
                onClick={() => setSecFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 1. Formula & Law Bank */}
          {(secFilter === "all" || secFilter === "formulas") && (
            <section aria-label="Formulas and key equations">
              <h3 className="rev-sec-title">
                <span className="rev-sec-dot" aria-hidden="true" />
                Formulas, Identities &amp; Core Rules
              </h3>
              <ul className="rev-formula-grid">
                {currentSheet.formulas.map((f, idx) => (
                  <li key={idx} className="rev-formula-card">
                    <div className="rev-formula-top">
                      <span className="rev-formula-label">{f.label}</span>
                    </div>
                    <div className="rev-formula-expr">{f.expr}</div>
                    <p className="rev-formula-note">{f.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 2. Important Board Questions & Step-by-Step Solutions */}
          {(secFilter === "all" || secFilter === "questions") && (
            <section aria-label="Important board questions">
              <div className="row-between" style={{ marginBottom: "0.4rem" }}>
                <h3 className="rev-sec-title" style={{ margin: 0 }}>
                  <span className="rev-sec-dot" aria-hidden="true" />
                  Important Board Questions &amp; Solved PYQs
                </h3>
                <div style={{ display: "flex", gap: "0.4rem" }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: 34, padding: "0 0.75rem", fontSize: "0.78rem" }}
                    onClick={() => toggleAllSolutions(currentSheet, true)}
                  >
                    Show all solutions
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: 34, padding: "0 0.75rem", fontSize: "0.78rem" }}
                    onClick={() => toggleAllSolutions(currentSheet, false)}
                  >
                    Hide all
                  </button>
                </div>
              </div>

              <ul className="rev-q-list">
                {currentSheet.importantQuestions.map((iq, idx) => {
                  const qKey = `${currentSheet.chapterSlug}-${idx}`;
                  const isOpen = openSolutions[qKey] ?? idx === 0;
                  return (
                    <li key={qKey} className="rev-q-card">
                      <div className="rev-q-top">
                        <div className="rev-q-meta">
                          <span className="rev-q-num">Q{idx + 1}</span>
                          <span className="rev-q-tag">{iq.tag}</span>
                        </div>
                        <span className="rev-q-marks">
                          {iq.marks} {iq.marks === 1 ? "Mark" : "Marks"}
                        </span>
                      </div>

                      <p className="rev-q-text">{iq.question}</p>

                      {isOpen && (
                        <div className="rev-q-sol">
                          <strong>Step-by-Step Solution: </strong>
                          {iq.solution}
                        </div>
                      )}

                      <div className="rev-q-actions">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ minHeight: 36, padding: "0 0.85rem", fontSize: "0.82rem" }}
                          onClick={() => toggleSolution(qKey)}
                        >
                          {isOpen ? "Hide solution" : "Show step-by-step solution"}
                        </button>
                        <Link
                          href={`/student/ai-chat?q=${encodeURIComponent(
                            `/steps ${iq.question}`
                          )}`}
                          className="btn btn-ghost"
                          style={{ minHeight: 36, padding: "0 0.85rem", fontSize: "0.82rem" }}
                        >
                          Ask AI Tutor →
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* 3. Must-Know Concepts & Exam Notes */}
          {(secFilter === "all" || secFilter === "concepts") && (
            <section aria-label="Must-know concepts">
              <h3 className="rev-sec-title">
                <span className="rev-sec-dot" aria-hidden="true" />
                Must-Know Concepts &amp; Revision Points
              </h3>
              <ul className="rev-concepts">
                {currentSheet.keyPoints.map((kp, idx) => (
                  <li key={idx} className="rev-concept-card">
                    <strong>
                      {idx + 1}. {kp.title}
                    </strong>
                    <p>{kp.detail}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 4. Quick-Reference Comparison Table */}
          {(secFilter === "all" || secFilter === "table") && (
            <section aria-label="Quick reference summary table">
              <h3 className="rev-sec-title">
                <span className="rev-sec-dot" aria-hidden="true" />
                {currentSheet.tableTitle}
              </h3>
              <div className="rev-table-wrap">
                <table className="rev-table">
                  <thead>
                    <tr>
                      {currentSheet.tableHeaders.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {currentSheet.tableRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx}>
                            {cIdx === 0 ? <strong>{cell}</strong> : cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 5. Exam Watch-Out Banner */}
          <div className="rev-watchout" role="note">
            <strong>Exam Watch-Out:</strong>
            {currentSheet.examWatchOut}
          </div>
        </article>
      )}
    </section>
  );
}
