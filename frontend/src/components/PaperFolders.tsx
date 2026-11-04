"use client";

import { useState } from "react";
import "@/styles/study-tools.css";
import FolderFloat from "@/components/reactbits/FolderFloat/FolderFloat";
import type { Paper } from "@/lib/papers";
import { subjects as contentSubjects } from "@/data/content";
import { useLite } from "@/lib/lite";

/* One ReactBits Folder Float per exam year. Tap a year folder and its subjects float out as tags; tap a subject to open that PDF.
   Click, not hover, so it works the same on a phone. */
const MISSING = "missing:";
const YEARS_SHOWN = 5;

export default function PaperFolders({ papers, classLevel }: { papers: Paper[]; classLevel: 10 | 12 }) {
  const [note, setNote] = useState("");
  const lite = useLite(); // older phones: the papers float without the physics engine
  // Years: every year that has a paper, plus the last few exam years, so the folders are there even before papers are added.
  const thisYear = new Date().getFullYear();
  const years = new Set<number>(papers.map((p) => p.year));
  for (let y = thisYear - 1; y > thisYear - 1 - YEARS_SHOWN; y--) years.add(y);
  const folders = [...years].sort((a, b) => b - a);
  // Subjects: the ones in the app plus any that have a paper. A subject with no paper for a year says so when tapped; no paper is ever made up.
  const names = new Set<string>(contentSubjects.filter((s) => s.classLevel === classLevel).map((s) => s.name));
  papers.forEach((p) => names.add(p.subject));
  const subjectNames = [...names].sort((a, b) => a.localeCompare(b));

  return (
    <section aria-label="Paper folders">
      <h2 className="pf-title">Years</h2>
      <p className="muted" style={{ marginTop: 0 }}>Tap a year, then tap a subject to open its paper.</p>
      <div className="pf-grid">
        {folders.map((year) => {
          const ofYear = papers.filter((p) => p.year === year);
          const items = [
            ...ofYear.map((p) => ({ label: p.label ? `${p.subject} ${p.label}` : p.subject, value: p.url })),
            ...subjectNames.filter((n) => !ofYear.some((p) => p.subject === n)).map((n) => ({ label: n, value: `${MISSING}${n} ${year}` })),
          ];
          return (
            <div key={year} className="pf-cell">
              <FolderFloat
                trigger="click"
                label={String(year)}
                sublabel={ofYear.length ? `${ofYear.length} ${ofYear.length === 1 ? "paper" : "papers"}` : "No papers yet"}
                items={items}
                onSelect={(value) => {
                  if (value.startsWith(MISSING)) {
                    setNote(`${value.slice(MISSING.length)} is not added yet.`);
                    return;
                  }
                  setNote("");
                  window.open(value, "_blank", "noopener,noreferrer");
                }}
                closeOnSelect={false}
                folderColor="var(--caramel)"
                frontColor="var(--yellow)"
                paperColor="var(--paper)"
                itemColor="var(--paper)"
                itemTextColor="var(--coffee-deep)"
                labelColor="var(--on-accent, #fff)"
                spread={150}
                physics={!lite}
              />
            </div>
          );
        })}
      </div>
      <p className="muted" role="status" style={{ minHeight: "1.4em" }}>{note}</p>
    </section>
  );
}
