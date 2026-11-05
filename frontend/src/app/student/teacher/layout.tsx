"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import "@/styles/teacher.css";
import { useSession } from "@/components/session";
import { CLASSES, ClassChoiceProvider, SUBJECT, useStored } from "@/components/teacher/teacher";

/* Frame for every teacher page: the admin-only gate, the heading, and the class chips that all the cards follow.
   There is no teacher role in the database yet, so for now only an admin session can open it. */
export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname() ?? "";
  const [sel, setSel] = useStored<string>("boardprep.teacher.class", "all");
  const home = pathname === "/student/teacher";

  if (!session.admin) return <p className="notice">The teacher dashboard is a preview and is open to admins only for now.</p>;

  return (
    <ClassChoiceProvider value={{ sel, setSel }}>
      <div className="tch">
        <p className="notice" role="status">
          Sample data. The teacher tables are not in the database yet, so numbers are for design only and entries stay in this browser.
        </p>
        {!home && (
          <Link href="/student/teacher" className="tch-back">
            Teacher home
          </Link>
        )}
        <header className="tch-head">
          <h1>{home ? `Hello, ${session.displayName}` : "Teacher"}</h1>
          <p className="muted">
            {SUBJECT} teacher · {CLASSES.length} classes
          </p>
        </header>
        <div className="tch-chips" role="group" aria-label="Choose a class">
          {[{ id: "all", name: "All classes" }, ...CLASSES].map((c) => (
            <button key={c.id} type="button" className="tch-chip" aria-pressed={sel === c.id} onClick={() => setSel(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        {children}
      </div>
    </ClassChoiceProvider>
  );
}
