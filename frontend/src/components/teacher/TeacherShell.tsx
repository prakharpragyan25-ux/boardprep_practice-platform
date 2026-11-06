"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import "@/styles/teacher.css";
import "@/styles/student-dashboard.css";
import { useSession } from "@/components/session";
import { CLASSES, ClassChoiceProvider, SUBJECT, useStored } from "@/components/teacher/teacher";
import Icon from "@/components/Icon";

/*
 * TeacherShell provides the class selection context and top-level guard for all teacher routes.
 * On subpages, it provides the navigation back to the main dashboard and the class chips.
 */
export default function TeacherShell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname() ?? "";
  const [sel, setSel] = useStored<string>("boardprep.teacher.class", "all");
  const isDashboard = pathname === "/teacher/dashboard" || pathname === "/teacher";

  // Strict role guard: non-teachers cannot render teacher content
  if (session.role !== "teacher" && !session.admin) {
    return (
      <div className="center-page" role="alert">
        <p className="notice">Access denied. Teacher account required.</p>
      </div>
    );
  }

  return (
    <ClassChoiceProvider value={{ sel, setSel }}>
      <div className="tch">
        {!isDashboard && (
          <div>
            <Link href="/teacher/dashboard" className="tch-back">
              <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                <Icon name="chevron" size={16} />
              </span>
              Back to Teacher Dashboard
            </Link>
            <div className="tch-chips-bar" style={{ marginTop: "0.5rem" }}>
              <span className="tch-chips-tag">Filter by class:</span>
              <div className="tch-chips" role="group" aria-label="Choose a class to filter">
                {[{ id: "all", name: "All classes" }, ...CLASSES].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="tch-chip"
                    aria-pressed={sel === c.id}
                    onClick={() => setSel(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {children}
      </div>
    </ClassChoiceProvider>
  );
}
