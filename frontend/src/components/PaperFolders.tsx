"use client";

import { useState } from "react";
import "@/styles/study-tools.css";
import FolderFloat from "@/components/reactbits/FolderFloat/FolderFloat";
import type { Paper } from "@/lib/papers";
import { useLite } from "@/lib/lite";

const ALL_SUBJECTS = [
  { slug: "maths", name: "Mathematics" },
  { slug: "science", name: "Science" },
  { slug: "social-science", name: "Social Science" },
  { slug: "hindi", name: "Hindi" },
  { slug: "ai", name: "Artificial Intelligence" },
];

const YEARS_SHOWN = 5;

export default function PaperFolders({
  papers,
  classLevel,
  selectedYear,
  selectedSubject,
  onSelectFilter,
}: {
  papers: Paper[];
  classLevel: 10 | 12;
  selectedYear: number | null;
  selectedSubject: string | null;
  onSelectFilter: (year: number, subjectSlug: string) => void;
}) {
  const [note, setNote] = useState("");
  const lite = useLite();

  const thisYear = new Date().getFullYear();
  const yearSet = new Set<number>(papers.map((p) => p.year));
  for (let y = thisYear - 1; y > thisYear - 1 - YEARS_SHOWN; y--) yearSet.add(y);
  const folders = [...yearSet].sort((a, b) => b - a);

  return (
    <section aria-label="Paper folders">
      <h2 className="pf-title">Years</h2>
      <p className="muted" style={{ marginTop: 0 }}>
        Tap a year folder to see subjects, then tap a subject to filter papers below.
      </p>

      <div className="pf-grid">
        {folders.map((year) => {
          const papersForYear = papers.filter((p) => p.year === year);
          const availableSlugs = new Set(papersForYear.map((p) => p.subjectSlug));

          // Float only unique subject items
          const items = ALL_SUBJECTS.map((sub) => {
            const hasPaper = availableSlugs.has(sub.slug);
            return {
              label: sub.name,
              value: hasPaper ? `${year}:${sub.slug}` : `missing:${sub.name} ${year}`,
            };
          });

          return (
            <div key={year} className="pf-cell">
              <FolderFloat
                trigger="click"
                label={String(year)}
                sublabel={
                  papersForYear.length
                    ? `${availableSlugs.size} ${availableSlugs.size === 1 ? "subject" : "subjects"}`
                    : "No papers yet"
                }
                items={items}
                onSelect={(value) => {
                  if (value.startsWith("missing:")) {
                    setNote(`${value.replace("missing:", "")} papers have not been added yet.`);
                    return;
                  }
                  setNote("");
                  const [y, s] = value.split(":");
                  onSelectFilter(Number(y), s);
                }}
                closeOnSelect={false}
                folderColor="var(--caramel)"
                frontColor="var(--yellow)"
                paperColor="var(--paper)"
                itemColor="var(--paper)"
                itemTextColor="var(--coffee-deep)"
                labelColor="var(--on-accent, #fff)"
                spread={140}
                physics={!lite}
              />
            </div>
          );
        })}
      </div>
      <p className="muted" role="status" style={{ minHeight: "1.4em", marginTop: "0.5rem" }}>
        {note}
      </p>
    </section>
  );
}