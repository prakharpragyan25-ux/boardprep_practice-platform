"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, signOut } from "@/lib/auth";
import type { DemoRole, DemoSession } from "@/lib/types";
import Icon from "@/components/Icon";
import ResumeBar from "@/components/ResumeBar";
import AvatarMenu from "@/components/AvatarMenu";
import ThemeToggle from "@/components/ThemeToggle";
import LatticeLoader from "@/components/reactbits/LatticeLoader/LatticeLoader";

const SessionContext = createContext<DemoSession | null>(null);

export function useSession(): DemoSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside AppShell");
  return session;
}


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
        <LatticeLoader label="Loading" pattern="spiral" color="var(--yellow)" />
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
            <ThemeToggle />
            <AvatarMenu name={session.displayName} role={role} onLogout={logout} />
          </div>
        </header>

        <div className="app-body">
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