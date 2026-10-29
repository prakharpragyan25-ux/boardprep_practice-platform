"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, signOut } from "@/lib/auth";
import type { DemoRole, DemoSession } from "@/lib/types";

const SessionContext = createContext<DemoSession | null>(null);

export function useSession(): DemoSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside AppShell");
  return session;
}

const links: Record<DemoRole, { href: string; label: string }[]> = {
  student: [
    { href: "/student/dashboard", label: "Dashboard" },
    { href: "/student/pyqs", label: "PYQs" },
    { href: "/student/mock-tests", label: "Mock tests" },
    { href: "/student/revision-tests", label: "Revision tests" },
  ],
  teacher: [{ href: "/teacher/dashboard", label: "Dashboard" }],
};

/*
 * Wraps signed-in pages. The redirects here are for a smooth experience only.
 * Real protection comes from Supabase RLS. See docs/security.md.
 */
export default function AppShell({ role, children }: { role: DemoRole; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [session, setSession] = useState<DemoSession | null>(null);

  useEffect(() => {
    const current = getSession();
    if (!current) {
      router.replace("/login");
    } else if (current.role !== role) {
      router.replace(`/${current.role}/dashboard`);
    } else {
      setSession(current);
    }
  }, [role, router]);

  if (!session) {
    return (
      <div className="center-page" aria-busy="true">
        <div className="skeleton" style={{ width: 280, height: 120 }} />
      </div>
    );
  }

  return (
    <SessionContext.Provider value={session}>
      <div className="shell">
        <nav className="side" aria-label="Main">
          <div className="logo">
            Board<b>Prep</b>
          </div>
          {links[role].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="nav-link"
              aria-current={pathname === l.href || pathname.startsWith(l.href + "/") ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
          <div className="side-foot">
            <div style={{ color: "var(--ink)" }}>{session.displayName}</div>
            <div style={{ textTransform: "capitalize" }}>{session.role}</div>
            <button
              className="btn btn-ghost"
              style={{ marginTop: "0.6rem", minHeight: 36 }}
              onClick={() => {
                signOut();
                router.replace("/login");
              }}
            >
              Log out
            </button>
          </div>
        </nav>
        <main className="main">{children}</main>
      </div>
    </SessionContext.Provider>
  );
}
