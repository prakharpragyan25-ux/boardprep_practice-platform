"use client";

import "@/styles/study-tools.css";
import Folder from "@/components/reactbits/Folder/Folder";
import ClientOnly from "@/components/ClientOnly";
import LiteFolder from "@/components/LiteFolder";
import { useLite } from "@/lib/lite";
import { subjects as contentSubjects } from "@/data/content";
import type { RevisionItem } from "@/lib/revision";

const NONE = "Nothing added yet";

/* One ReactBits Book per subject. Open it and the chapters fan out like pages; tap a page to open that cheat sheet or video. */
export default function RevisionBooks({ items, classLevel, kind }: { items: RevisionItem[]; classLevel: 10 | 12; kind: "sheets" | "videos" }) {
  const names = new Set<string>(contentSubjects.filter((s) => s.classLevel === classLevel).map((s) => s.name));
  items.forEach((i) => names.add(i.subject));
  const books = [...names].sort((a, b) => a.localeCompare(b));
  const lite = useLite();

  return (
    <ClientOnly height={300}>
      <div className={lite ? "mf-grid books lite" : "mf-grid books"}>
        {books.map((name) => {
          const pages = items.filter((i) => i.subject === name).sort((a, b) => a.chapter.localeCompare(b.chapter));
          const count = `${pages.length} ${kind === "sheets" ? (pages.length === 1 ? "cheat sheet" : "cheat sheets") : pages.length === 1 ? "video" : "videos"}`;
          if (lite) {
            return (
              <div key={name} className="mf-cell lite">
                <LiteFolder
                  kind="book"
                  label={name}
                  note={count}
                  items={
                    pages.length
                      ? pages.map((i) => ({ title: i.title || i.chapter, description: kind === "sheets" ? `Cheat sheet, ${i.ext.toUpperCase()}` : "Short video", onOpen: () => window.open(i.url, "_blank", "noopener,noreferrer") }))
                      : [{ title: NONE, description: kind === "sheets" ? "No cheat sheets yet" : "No videos yet" }]
                  }
                />
              </div>
            );
          }
          return (
            <div key={name} className="mf-cell">
              <Folder
                mode="book"
                variant="solid"
                color="#7f9c86"
                paperColor="#f4efe6"
                label={name}
                size={1}
                items={
                  pages.length
                    ? pages.map((i) => ({ title: i.title || i.chapter, description: kind === "sheets" ? `Cheat sheet, ${i.ext.toUpperCase()}` : "Short video" }))
                    : [{ title: NONE, description: kind === "sheets" ? "No cheat sheets yet" : "No videos yet" }]
                }
                onItemClick={(_item, index) => {
                  const page = pages[index];
                  if (page) window.open(page.url, "_blank", "noopener,noreferrer");
                }}
              />
              <p className="muted mf-note">{count}</p>
            </div>
          );
        })}
      </div>
    </ClientOnly>
  );
}
