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
 * Wraps signed-in pages. The redirects here protect access based on the role.
 * If a student enters the URL for a teacher page, they are immediately redirected back to their student dashboard.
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
      } else if (current.role !== role) {
        // Enforce role route isolation: redirect to the user's appropriate dashboard
        const target =
          current.role === "teacher"
            ? "/teacher/dashboard"
            : current.role === "admin"
              ? "/student/admin"
              : "/student/dashboard";
        router.replace(target);
      } else {
        setSession(current);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, router]);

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

  const dashboardPath = `/${role}/dashboard`;

  return (
    <SessionContext.Provider value={session}>
      <div className="app">
        <header className="topbar">
          <Link href={dashboardPath} className="logo-link" aria-label={`BoardPrep, back to ${role === "student" ? "Study" : "Dashboard"}`}>
            <Logo />
          </Link>
          <div className="top-right">
            <span className="hi">Hi, {session.displayName}</span>
            <ThemeToggle />
            <AvatarMenu name={session.displayName} role={role} admin={session.admin} onLogout={logout} />
          </div>
        </header>

        <div className="app-body">
          <main className="main">
            {pathname !== dashboardPath && (
              <Link href={dashboardPath} className="back">
                <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                  <Icon name="chevron" size={16} />
                </span>
                Back to {role === "student" ? "Study" : "Dashboard"}
              </Link>
            )}
            {children}
          </main>
          {role === "student" && <AskAiDock />}
        </div>

        {role === "student" && <ResumeBar userId={session.userId} />}
      </div>
    </SessionContext.Provider>
  );
}