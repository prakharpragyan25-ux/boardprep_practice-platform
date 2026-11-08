"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { refreshSession, signOut } from "@/lib/auth";
import type { AppRole, AppSession } from "@/lib/types";
import Icon from "@/components/Icon";
import ResumeBar from "@/components/ResumeBar";
import AskAiDock from "@/components/AskAiDock";
import AvatarMenu from "@/components/AvatarMenu";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";
import LatticeLoader from "@/components/reactbits/LatticeLoader/LatticeLoader";

const SessionContext = createContext<AppSession | null>(null);

export function useSession(): AppSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside AppShell");
  return session;
}

/*
 * Wraps signed-in pages. The redirects here are for a smooth experience only.
 * Real protection comes from Supabase RLS. See docs/security.md.
 */
export default function AppShell({ role, children }: { role: AppRole; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [session, setSession] = useState<AppSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // With Supabase connected this checks the login is still valid; without it the saved session is read.
      const current = await refreshSession();
      if (cancelled) return;
      if (!current) {
        router.replace("/login");
        return;
      }

      const isTeacherRoute = pathname.startsWith("/teacher") || pathname.startsWith("/student/teacher");
      const isAdminRoute = pathname.startsWith("/student/admin") || pathname.startsWith("/admin");

      // 1. Admins (including the 009 shortcut account) can access everything seamlessly
      if (current.admin) {
        setSession(current);
        return;
      }

      // 2. Teachers can access all teacher views and student study views
      if (current.role === "teacher") {
        if (isAdminRoute) {
          router.replace("/teacher/dashboard");
          return;
        }
        setSession(current);
        return;
      }

      // 3. Regular students can access student views, but not teacher or admin tools
      if (isTeacherRoute || isAdminRoute) {
        router.replace("/student/dashboard");
        return;
      }

      setSession(current);
    })();
    return () => {
      cancelled = true;
    };
  }, [role, router, pathname]);

  if (!session) {
    return (
      <div className="center-page" aria-busy="true">
        <LatticeLoader label="Loading" pattern="spiral" color="var(--yellow)" />
      </div>
    );
  }

  const logout = () => {
    signOut();
    router.replace("/login");
  };

  const isTeacherView = pathname.startsWith("/teacher") || pathname.startsWith("/student/teacher");
  const homeHref =
    isTeacherView || session.role === "teacher"
      ? (pathname.startsWith("/teacher") ? "/teacher/dashboard" : "/student/teacher")
      : "/student/dashboard";

  return (
    <SessionContext.Provider value={session}>
      <div className="app">
        <header className="topbar">
          <Link href={homeHref} className="logo-link" aria-label="BoardPrep">
            <Logo />
          </Link>
          <div className="top-right">
            {(session.role === "teacher" || session.admin) && (
              <nav className="tch-nav-switcher" aria-label="Dashboard Switcher" style={{ display: "inline-flex", gap: "0.4rem", alignItems: "center", marginRight: "0.5rem" }}>
                {isTeacherView ? (
                  <Link href="/student/dashboard" className="btn btn-ghost small" style={{ fontSize: "0.82rem", padding: "0.25rem 0.6rem", textDecoration: "none" }}>
                    Go to Student View →
                  </Link>
                ) : (
                  <Link href={pathname.startsWith("/teacher") ? "/teacher/dashboard" : "/student/teacher"} className="btn btn-ghost small" style={{ fontSize: "0.82rem", padding: "0.25rem 0.6rem", textDecoration: "none" }}>
                    Teacher Dashboard →
                  </Link>
                )}
                {session.admin && !pathname.startsWith("/student/admin") && !pathname.startsWith("/admin") && (
                  <Link href="/student/admin" className="btn btn-ghost small" style={{ fontSize: "0.82rem", padding: "0.25rem 0.6rem", textDecoration: "none" }}>
                    Admin Doubts
                  </Link>
                )}
              </nav>
            )}
            <span className="hi">Hi, {session.displayName}</span>
            <ThemeToggle />
            <AvatarMenu
              name={session.displayName}
              role={session.role}
              admin={session.admin}
              onLogout={logout}
            />
          </div>
        </header>

        <div className="app-body">
          <main className="main">
            {/* Show "Back to Study" strictly in student study sub-pages; NEVER inside teacher or admin dashboards */}
            {!isTeacherView &&
              pathname !== "/student/dashboard" &&
              pathname !== "/teacher" &&
              pathname !== "/teacher/dashboard" &&
              !pathname.startsWith("/student/admin") &&
              !pathname.startsWith("/admin") && (
                <Link href="/student/dashboard" className="back">
                  <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                    <Icon name="chevron" size={16} />
                  </span>
                  Back to Study
                </Link>
              )}
            {children}
          </main>
          <AskAiDock />
        </div>

        {session.role === "student" && !session.admin && !isTeacherView && <ResumeBar userId={session.userId} />}
      </div>
    </SessionContext.Provider>
  );
}
