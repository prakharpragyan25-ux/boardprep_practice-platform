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

// Only the home screen lives in the sidebar. Questions, tests and results are
// reached from the cards on the Study screen, so nothing is listed twice.
const sections: Record<DemoRole, Section[]> = {
  student: [{ title: "Home", items: [study] }],
  teacher: [{ title: "Manage", items: [{ href: "/teacher/dashboard", label: "Dashboard", icon: "study" }] }],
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
          <Link href={`/${role}/dashboard`} className="logo" style={{ margin: 0, color: "var(--ink)" }}>
            Board<b>Prep</b>
          </Link>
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
          <main className="main">
            {pathname !== `/${role}/dashboard` && (
              <Link href={`/${role}/dashboard`} className="back">
                <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                  <Icon name="chevron" size={16} />
                </span>
                Back to {role === "student" ? "Study" : "Dashboard"}
              </Link>
            )}
            {children}
          </main>
        </div>


        {role === "student" && <ResumeBar userId={session.userId} />}
      </div>
    </SessionContext.Provider>
  );
}