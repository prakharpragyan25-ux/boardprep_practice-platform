"use client";

import { usePathname } from "next/navigation";
import "@/styles/teacher.css";
import "@/styles/student-dashboard.css";
import { useSession } from "@/components/session";
import { CLASSES, ClassChoiceProvider, useStored } from "@/components/teacher/teacher";

/*
 * TeacherShell provides the class selection context and top-level guard for all teacher routes.
 * Subpages inherit the global "Go to dashboard" back navigation from AppShell.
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
          <div className="tch-chips-bar" style={{ marginBottom: "0.5rem" }}>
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
        )}
        {children}
      </div>
    </ClassChoiceProvider>
  );
}
