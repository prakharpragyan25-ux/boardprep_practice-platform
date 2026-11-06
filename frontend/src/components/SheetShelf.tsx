"use client";

import { useEffect, useRef, useState } from "react";
import "@/styles/folders.css";
import { subjects as contentSubjects } from "@/data/content";
import { gsap, prefersReducedMotion } from "@/lib/fx";
import type { RevisionItem } from "@/lib/revision";

/* Cheat sheets and short videos as a shelf: subject tabs on top and a sliding row of note cards below.
   Tap a card to open the file. It stays tidy with any number of subjects or sheets, because both rows scroll sideways. */
export default function SheetShelf({ items, classLevel, kind }: { items: RevisionItem[]; classLevel: 10 | 12; kind: "sheets" | "videos" }) {
  const names = new Set<string>(contentSubjects.filter((s) => s.classLevel === classLevel).map((s) => s.name));
  items.forEach((i) => names.add(i.subject));
  const subjects = [...names].sort((a, b) => a.localeCompare(b));
  const firstWithItems = subjects.find((n) => items.some((i) => i.subject === n)) ?? subjects[0] ?? "";
  const [subject, setSubject] = useState(firstWithItems);
  const rail = useRef<HTMLUListElement>(null);
  const active = subjects.includes(subject) ? subject : firstWithItems;
  const cards = items.filter((i) => i.subject === active).sort((a, b) => a.chapter.localeCompare(b.chapter));

  useEffect(() => {
    const list = rail.current;
    if (!list || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from(list.children, { x: 40, opacity: 0, duration: 0.45, stagger: 0.06, ease: "power3.out", clearProps: "transform,opacity" });
    }, list);
    return () => ctx.revert();
  }, [active, kind]);

  if (subjects.length === 0) return null;
  const noun = kind === "sheets" ? "cheat sheets" : "short videos";

  return (
    <section aria-label={noun}>
      <div className="shelf-tabs" role="tablist" aria-label="Subject">
        {subjects.map((n) => (
          <button key={n} type="button" role="tab" aria-selected={n === active} className={`shelf-tab${n === active ? " on" : ""}`} onClick={() => setSubject(n)}>
            {n}
          </button>
        ))}
      </div>
      <ul className="shelf-rail" ref={rail}>
        {cards.length === 0 ? (
          <li>
            <div className="note-card empty">
              <strong>Nothing added yet</strong>
              <small>No {noun} for {active} yet.</small>
            </div>
          </li>
        ) : (
          cards.map((i) => (
            <li key={i.id}>
              <button type="button" className={`note-card${i.kind === "video" ? " video" : ""}`} onClick={() => window.open(i.url, "_blank", "noopener,noreferrer")}>
                <span>
                  <strong>{i.title || i.chapter}</strong>
                  <br />
                  <small>{i.kind === "video" ? "Short video" : `Cheat sheet, ${i.ext.toUpperCase()}`}</small>
                </span>
                <span className="note-go">{i.kind === "video" ? "Play" : "Open"} →</span>
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
