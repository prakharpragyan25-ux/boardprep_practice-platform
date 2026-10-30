"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, signOut } from "@/lib/auth";
import type { DemoRole, DemoSession } from "@/lib/types";
import Icon, { type IconName } from "@/components/Icon";
import ResumeBar from "@/components/ResumeBar";

const SessionContext = createContext<DemoSession | null>(null);

export function useSession(): DemoSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside AppShell");
  return session;
}

type Item = { href: string; label: string; icon: IconName; match?: string[] };
type Section = { title: string; items: Item[] };

const study: Item = { href: "/student/dashboard", label: "Study", icon: "study" };
const questions: Item = { href: "/student/pyqs", label: "Questions", icon: "questions" };
const mock: Item = { href: "/student/mock-tests", label: "Mock tests", icon: "mock", match: ["/student/mock-tests", "/student/tests"] };
const revision: Item = { href: "/student/revision-tests", label: "Revision tests", icon: "revision" };
const results: Item = { href: "/student/results", label: "My results", icon: "results" };

const sections: Record<DemoRole, Section[]> = {
  student: [
    { title: "Learn", items: [study, questions] },
    { title: "Tests", items: [mock, revision, results] },
  ],
  teacher: [{ title: "Manage", items: [{ href: "/teacher/dashboard", label: "Dashboard", icon: "study" }] }],
};

const tabs: Record<DemoRole, Item[]> = {
  student: [study, questions, { ...mock, label: "Tests", match: ["/student/mock-tests", "/student/revision-tests", "/student/tests"] }, results],
  teacher: [{ href: "/teacher/dashboard", label: "Dashboard", icon: "study" }],
};

const isActive = (pathname: string, item: Item) =>
  (item.match ?? [item.href]).some((p) => pathname === p || pathname.startsWith(p + "/"));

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

  const logout = () => {
    signOut();
    router.replace("/login");
  };

  return (
    <SessionContext.Provider value={session}>
      <div className="app">
        <header className="topbar">
          <div className="logo" style={{ margin: 0 }}>
            Board<b>Prep</b>
          </div>
          <div className="top-right">
            <span className="hi">Hi, {session.displayName}</span>
            <span className="avatar" aria-hidden="true">
              {session.displayName.charAt(0).toUpperCase()}
            </span>
            <button className="btn btn-ghost" style={{ minHeight: 34 }} onClick={logout}>
              Log out
            </button>
          </div>
        </header>

        <div className="app-body">
          <nav className="side" aria-label="Main">
            {sections[role].map((section) => (
              <div key={section.title}>
                <p className="side-title">{section.title}</p>
                {section.items.map((item) => (
                  <Link key={item.href} href={item.href} className="nav-link" aria-current={isActive(pathname, item) ? "page" : undefined}>
                    <Icon name={item.icon} size={20} />
                    {item.label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <main className="main">{children}</main>
        </div>

        <nav className="tabbar" aria-label="Tabs">
          {tabs[role].map((item) => (
            <Link key={item.href} href={item.href} className="tab" aria-current={isActive(pathname, item) ? "page" : undefined}>
              <Icon name={item.icon} size={22} />
              {item.label}
            </Link>
          ))}
        </nav>

        {role === "student" && <ResumeBar userId={session.userId} />}
      </div>
    </SessionContext.Provider>
  );
}