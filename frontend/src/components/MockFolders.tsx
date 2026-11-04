"use client";

import "@/styles/study-tools.css";
import { useRouter } from "next/navigation";
import Folder from "@/components/reactbits/Folder/Folder";
import ClientOnly from "@/components/ClientOnly";
import LiteFolder from "@/components/LiteFolder";
import { useLite } from "@/lib/lite";
import { subjectById, testMarks } from "@/data/content";
import type { Attempt, Test } from "@/lib/types";

/* One ReactBits glass Folder per subject. Open it and the mock tests slide out as papers; tap one to start it. */
export default function MockFolders({ tests, attempts }: { tests: Test[]; attempts: Attempt[] | null }) {
  const router = useRouter();
  const lite = useLite();
  const bySubject = new Map<string, Test[]>();
  for (const t of tests) bySubject.set(t.subjectId, [...(bySubject.get(t.subjectId) ?? []), t]);

  return (
    <ClientOnly height={260}>
      <div className="mf-grid">
        {[...bySubject.entries()].map(([subjectId, list]) => (
          <div key={subjectId} className={lite ? "mf-cell lite" : "mf-cell"}>
            {lite ? (
              <LiteFolder
                kind="folder"
                label={subjectById(subjectId)?.name ?? "Mock tests"}
                note={`${list.length} ${list.length === 1 ? "test" : "tests"}`}
                items={list.map((t) => {
                  const last = attempts?.find((a) => a.testId === t.id);
                  return {
                    title: t.title,
                    description: `${t.questionIds.length} questions, ${testMarks(t)} marks, ${t.durationMinutes} min${last ? `. Last: ${last.result.percentage}%` : ""}`,
                    onOpen: () => router.push(`/student/tests/${t.id}`),
                  };
                })}
              />
            ) : (
            <Folder
              mode="flap"
              variant="glass"
              color="#d9935a"
              paperColor="#f4efe6"
              label={subjectById(subjectId)?.name ?? "Mock tests"}
              size={1.15}
              items={list.map((t) => {
                const last = attempts?.find((a) => a.testId === t.id);
                return {
                  title: t.title,
                  description: `${t.questionIds.length} questions, ${testMarks(t)} marks, ${t.durationMinutes} min${last ? `. Last: ${last.result.percentage}%` : ""}`,
                };
              })}
              onItemClick={(_item, index) => router.push(`/student/tests/${list[index].id}`)}
            />
            )}
            {!lite && <p className="muted mf-note">{list.length} {list.length === 1 ? "test" : "tests"}</p>}
          </div>
        ))}
      </div>
    </ClientOnly>
  );
}
