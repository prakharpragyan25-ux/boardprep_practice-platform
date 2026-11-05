"use client";

import Link from "next/link";
import { ACTIVITIES, CLASSES, DOUBTS, inSel, scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

type Slot = { question: string; answer: string };
type Item = { id: string };

/* Teacher home: the numbers for the chosen class, then one card per job. Each card opens its own page. */
export default function TeacherHome() {
  const { sel } = useClassChoice();
  const [qotd] = useStored<Record<string, Slot[]>>("boardprep.teacher.qotd", {});
  const [notes] = useStored<Record<string, Item[]>>("boardprep.teacher.announce", {});
  const [reqs] = useStored<Item[]>("boardprep.teacher.requests", []);

  const classes = CLASSES.filter((c) => inSel(sel, c.id));
  const students = classes.reduce((n, c) => n + c.students, 0);
  const active = classes.reduce((n, c) => n + c.active, 0);
  const avg = Math.round(classes.reduce((n, c) => n + c.avg * c.students, 0) / Math.max(students, 1));
  const doubts = DOUBTS.filter((d) => inSel(sel, d.classId)).length;
  const ready = (qotd[sel] ?? []).filter((s) => s.question.trim() && s.answer.trim()).length;
  const mock = ACTIVITIES[1];
  const mockDid = classes.reduce((n, c) => n + Math.round((c.students * (mock.did[c.id] ?? 0)) / 100), 0);

  const cards: { href: string; title: string; line: string; isNew?: boolean }[] = [
    { href: "qotd", title: "Question of the Day", line: `${ready} of 5 days ready` },
    { href: "reports", title: "Who did what", line: `Mock test: ${mockDid} did, ${students - mockDid} did not` },
    { href: "doubts", title: "Doubts", line: `${doubts} open` },
    { href: "announcements", title: "Announcements", line: `${(notes[sel] ?? []).length} posted`, isNew: true },
    { href: "goals", title: "Weekly goal", line: "Set a target for the class", isNew: true },
    { href: "praise", title: "Shout-outs", line: "Send a kind word to a student", isNew: true },
    { href: "upload", title: "Mock test and video", line: "Add a mock test or revision video" },
    { href: "requests", title: "Ask the admin", line: `${reqs.length} request${reqs.length === 1 ? "" : "s"} sent` },
  ];

  return (
    <>
      <section className="tch-stats" aria-label={`${scopeText(sel)} numbers`}>
        <div className="card tch-stat"><strong>{students}</strong><span>Students</span></div>
        <div className="card tch-stat"><strong>{active}/{students}</strong><span>Practised this week</span></div>
        <div className="card tch-stat"><strong>{avg}%</strong><span>Average score</span></div>
        <div className="card tch-stat"><strong>{doubts}</strong><span>Open doubts</span></div>
      </section>

      <nav className="tch-cards" aria-label="Teacher tools">
        {cards.map((c) => (
          <Link key={c.href} href={`/student/teacher/${c.href}`} className="card tch-card">
            <span className="tch-card-title">
              {c.title}
              {c.isNew && <span className="tch-new">New</span>}
            </span>
            <span className="tch-card-line">{c.line}</span>
            <span className="tch-card-go" aria-hidden="true">Open</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
