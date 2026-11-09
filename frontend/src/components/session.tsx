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

function canAccessRoute(
  user: AppSession,
  layoutRole: AppRole,
  pathname: string
): boolean {
  // Admins can access all admin, teacher, and student routes
  if (user.role === "admin" || user.admin) return true;
  // Teachers can access teacher and student views
  if (user.role === "teacher") {
    return layoutRole !== "admin" && !pathname.startsWith("/admin");
  }
  // Students cannot access teacher-only or admin screens
  if (
    layoutRole === "teacher" ||
    layoutRole === "admin" ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/admin")
  ) {
    return false;
  }
  return true;
}

/*
 * Wraps signed-in pages. The redirects here are for a smooth experience only.
 * Real protection comes from Supabase RLS and backend token checks.
 */
export default function AppShell({
  role,
  children,
}: {
  role: AppRole;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const isTeacherRoute = pathname.startsWith("/teacher");
  const isAdminRoute = pathname.startsWith("/admin");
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
        router.replace(
          active.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard"
        );
      } else {
        setSession(active);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [role, pathname, router]);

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

  const isAdminUser = session.role === "admin" || Boolean(session.admin);
  const isTeacherUser = session.role === "teacher";
  const homeHref = isAdminUser
    ? "/admin"
    : isTeacherUser
    ? "/teacher/dashboard"
    : "/student/dashboard";

  const isDashboardHome =
    pathname === `/${role}/dashboard` ||
    pathname === "/student/dashboard" ||
    pathname === "/teacher" ||
    pathname === "/teacher/dashboard" ||
    pathname === "/admin";

  return (
    <SessionContext.Provider value={session}>
      <div className="app">
        <header className="topbar">
          <Link
            href={homeHref}
            className="logo-link"
            aria-label="BoardPrep, back to Home"
          >
            <Logo />
          </Link>
          <div className="top-right">
            {(isTeacherUser || isAdminUser) && (
              <nav
                className="tch-nav-switcher"
                aria-label="Dashboard Switcher"
                style={{
                  display: "inline-flex",
                  gap: "0.4rem",
                  alignItems: "center",
                  marginRight: "0.5rem",
                }}
              >
                {isTeacherView ? (
                  <Link
                    href="/student/dashboard"
                    className="btn btn-ghost small"
                    style={{
                      fontSize: "0.82rem",
                      padding: "0.25rem 0.6rem",
                      textDecoration: "none",
                    }}
                  >
                    Student View →
                  </Link>
                ) : (
                  <Link
                    href="/teacher"
                    className="btn btn-ghost small"
                    style={{
                      fontSize: "0.82rem",
                      padding: "0.25rem 0.6rem",
                      textDecoration: "none",
                    }}
                  >
                    Teacher View →
                  </Link>
                )}
                {isAdminUser && !isAdminRoute && (
                  <Link
                    href="/admin"
                    className="btn btn-ghost small"
                    style={{
                      fontSize: "0.82rem",
                      padding: "0.25rem 0.6rem",
                      textDecoration: "none",
                    }}
                  >
                    Admin Panel →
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
            {!isDashboardHome && !isTeacherRoute && !isAdminRoute && (
              <Link
                href={isTeacherUser ? "/teacher/dashboard" : "/student/dashboard"}
                className="back"
              >
                <span
                  style={{ display: "inline-flex", transform: "rotate(180deg)" }}
                >
                  <Icon name="chevron" size={16} />
                </span>
                Back to {isTeacherUser ? "Teacher Hub" : "Study"}
              </Link>
            )}
            {children}
          </main>
          <AskAiDock />
        </div>

        {session.role === "student" && !isTeacherRoute && !isAdminRoute && (
          <ResumeBar userId={session.userId} />
        )}
      </div>
    </SessionContext.Provider>
  );
}
