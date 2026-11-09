"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, refreshSession, signOut } from "@/lib/auth";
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

function canAccessRoute(user: AppSession, layoutRole: AppRole, pathname: string): boolean {
  // Teachers and admins can access all teacher and student views (including mocks, test runner, and preview screens)
  if (user.role === "teacher" || user.admin) return true;
  // Students cannot access teacher-only or admin screens
  if (
    layoutRole === "teacher" ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/student/teacher") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/student/admin")
  ) {
    return false;
  }
  return true;
}

/*
 * Wraps signed-in pages. The redirects here are for a smooth experience only.
 * Real protection comes from Supabase RLS. See docs/security.md.
 */
export default function AppShell({ role, children }: { role: AppRole; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const isTeacherRoute =
    pathname.startsWith("/teacher") || pathname.startsWith("/student/teacher");
  const isAdminRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/student/admin");
  const isTeacherView = isTeacherRoute;

  const [session, setSession] = useState<AppSession | null>(() => {
    const cached = getSession();
    return cached && canAccessRoute(cached, role, pathname) ? cached : null;
  });

  useEffect(() => {
    let cancelled = false;
    const cached = getSession();
    if (cached && canAccessRoute(cached, role, pathname)) {
      setSession(cached);
    }

    (async () => {
      const current = await refreshSession();
      if (cancelled) return;
      const active = current ?? getSession();
      if (!active) {
        router.replace("/login");
      } else if (!canAccessRoute(active, role, pathname)) {
        router.replace("/student/dashboard");
      } else if (active.role === "student" && !active.admin && (isTeacherRoute || isAdminRoute)) {
        router.replace("/student/dashboard");
      } else {
        setSession(active);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [role, pathname, router, isTeacherRoute, isAdminRoute]);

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

  const isTeacherUser = session.role === "teacher";
  const homeHref = isTeacherUser ? "/teacher/dashboard" : `/${session.role}/dashboard`;
  const isDashboardHome =
    pathname === `/${role}/dashboard` ||
    pathname === "/student/dashboard" ||
    pathname === "/teacher" ||
    pathname === "/teacher/dashboard";

  return (
    <SessionContext.Provider value={session}>
      <div className="app">
        <header className="topbar">
          <Link href={homeHref} className="logo-link" aria-label="BoardPrep, back to Home">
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
            {!isDashboardHome && !isTeacherRoute && (
              <Link href={isTeacherUser ? "/teacher/dashboard" : "/student/dashboard"} className="back">
                <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                  <Icon name="chevron" size={16} />
                </span>
                Back to {isTeacherUser ? "Teacher Hub" : "Study"}
              </Link>
            )}
            {children}
          </main>
          <AskAiDock />
        </div>

        {session.role === "student" && !isTeacherRoute && <ResumeBar userId={session.userId} />}
      </div>
    </SessionContext.Provider>
  );
}
