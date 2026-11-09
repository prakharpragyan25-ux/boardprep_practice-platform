"use client";

import { createContext, useContext, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "@/styles/student-dashboard.css";
import "@/styles/teacher.css";
import { useSession } from "@/components/session";
import Icon, { type IconName } from "@/components/Icon";
import StatOrb from "@/components/StatOrb";
import SplitText from "@/components/reactbits/SplitText/SplitText";
import TextType from "@/components/reactbits/TextType/TextType";
import { useDashboardIntro } from "@/components/useDashboardIntro";
import { useStored } from "@/components/teacher/teacher";

export type AdminClassFilter = "all" | "10" | "12";

type AdminClassContextValue = {
  classFilter: AdminClassFilter;
  setClassFilter: (val: AdminClassFilter) => void;
};

const AdminClassContext = createContext<AdminClassContextValue>({
  classFilter: "all",
  setClassFilter: () => undefined,
});

export function useAdminClass() {
  return useContext(AdminClassContext);
}

type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  icon: IconName;
  matchPrefix?: string[];
};

const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    href: "/admin",
    label: "Overview & Doubts / AI Audit",
    shortLabel: "Doubts & AI Audit",
    icon: "doubt",
    matchPrefix: ["/admin/doubts"],
  },
  {
    href: "/admin/users",
    label: "User & Role Manager",
    shortLabel: "Users & Roles",
    icon: "users",
  },
  {
    href: "/admin/curriculum",
    label: "Syllabus & Chapters Manager",
    shortLabel: "Curriculum",
    icon: "book",
  },
  {
    href: "/admin/storage",
    label: "Storage & Content Audit Hub",
    shortLabel: "Storage & Content",
    icon: "mock",
  },
];

function isRouteActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/admin") {
    return (
      pathname === "/admin" ||
      pathname === "/admin/" ||
      Boolean(item.matchPrefix?.some((p) => pathname.startsWith(p)))
    );
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/*
 * Shared layout shell for every Admin Panel page (/admin/*), modeled after TeacherShell.tsx
 * with cheerful centered cards, StatOrbs, Class 10 & 12 filtering, and quick view switchers.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname() ?? "/admin";
  const [classFilter, setClassFilter] = useStored<AdminClassFilter>(
    "boardprep.admin.class",
    "all"
  );
  const rootRef = useRef<HTMLDivElement>(null);
  useDashboardIntro(rootRef);

  const isAllowed = session.role === "admin" || Boolean(session.admin);

  if (!isAllowed) {
    return (
      <div className="stack sd tch">
        <div className="card tch-block" style={{ textAlign: "center", padding: "2rem" }}>
          <h2 style={{ marginTop: 0 }}>Admin Access Required</h2>
          <p className="muted">
            Sign in with an admin account or the admin access key to open the CBSE Class 10 &amp; 12 Admin Panel.
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: "0.75rem",
              marginTop: "1.25rem",
              flexWrap: "wrap",
            }}
          >
            <Link href="/student/dashboard" className="btn btn-primary" style={{ textDecoration: "none" }}>
              Go to Student View
            </Link>
            <Link href="/login" className="btn btn-secondary" style={{ textDecoration: "none" }}>
              Sign In as Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeNav =
    ADMIN_NAV_ITEMS.find((item) => isRouteActive(pathname, item)) ??
    ADMIN_NAV_ITEMS[0];

  const isOverview = pathname === "/admin" || pathname === "/admin/doubts";

  return (
    <AdminClassContext.Provider value={{ classFilter, setClassFilter }}>
      <div className="stack sd tch adm-shell" ref={rootRef}>
        {/* Top Status Pill Banner + Quick Switch Links */}
        <div
          className="tch-banner-note adm-banner-note"
          role="status"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
            width: "100%",
            maxWidth: "1000px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span className="tch-banner-dot" aria-hidden="true" />
            <span>
              <strong>Admin Control Center</strong> · Signed in as{" "}
              {session.displayName || "Admin"} ({session.role.toUpperCase()})
            </span>
          </div>

          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.6rem",
              flexWrap: "wrap",
            }}
          >
            <Link
              href="/teacher"
              className="adm-quick-switch"
              style={{
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--yellow)",
                textDecoration: "none",
                padding: "0.22rem 0.7rem",
                borderRadius: "999px",
                border: "1px solid color-mix(in srgb, var(--yellow) 45%, transparent)",
                background: "color-mix(in srgb, var(--yellow) 12%, transparent)",
              }}
            >
              Teacher View →
            </Link>
            <Link
              href="/student/dashboard"
              className="adm-quick-switch"
              style={{
                fontSize: "0.82rem",
                fontWeight: 700,
                color: "var(--ink)",
                textDecoration: "none",
                padding: "0.22rem 0.7rem",
                borderRadius: "999px",
                border: "1px solid var(--line)",
                background: "color-mix(in srgb, var(--ink) 8%, var(--surface))",
              }}
            >
              Student View →
            </Link>
          </div>
        </div>

        {!isOverview && (
          <div className="tch-back-wrap">
            <Link href="/admin" className="tch-back">
              <span style={{ display: "inline-flex", transform: "rotate(180deg)" }}>
                <Icon name="chevron" size={16} />
              </span>
              Back to Admin Overview
            </Link>
          </div>
        )}

        {/* Header with SplitText, TextType, and StatOrbs */}
        <header className="sd-head tch-head">
          <div className="tch-head-text">
            <SplitText
              key={activeNav.href}
              text={
                isOverview
                  ? `Admin Hub · ${session.displayName || "Admin"}`
                  : activeNav.label
              }
              tag="h1"
              className="sd-title tch-title"
              splitType="chars"
              effect="rise"
              trigger="load"
            />
            <TextType
              as="p"
              className="muted sd-sub tch-subline"
              text="CBSE Class 10 & Class 12 command center · Manage users, syllabus chapters, storage buckets, doubts escalation, and Gemini AI telemetry."
              typingSpeed={18}
              initialDelay={300}
              showCursor={false}
              loop={false}
            />
          </div>

          <div className="stats tch-orbs" aria-label="Platform scope">
            <StatOrb
              tone="streak"
              value={10}
              tip="CBSE Class 10 board prep modules active."
            >
              <span className="orb-xp-l">CLS</span>
            </StatOrb>
            <StatOrb
              tone="xp"
              value={12}
              tip="CBSE Class 12 board prep modules active."
            >
              <span className="orb-xp-l">CLS</span>
            </StatOrb>
          </div>
        </header>

        {/* Primary Module Navigation Bar with Active-Route Highlighting */}
        <nav
          className="tch-chips adm-module-nav"
          aria-label="Admin Panel Modules"
          style={{
            padding: "0.4rem",
            borderRadius: "16px",
            background: "color-mix(in srgb, var(--surface) 85%, transparent)",
            border: "1px solid var(--line)",
            justifyContent: "center",
          }}
        >
          {ADMIN_NAV_ITEMS.map((item) => {
            const active = isRouteActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="tch-chip"
                aria-current={active ? "page" : undefined}
                aria-pressed={active}
                style={{
                  textDecoration: "none",
                  background: active ? "var(--yellow)" : undefined,
                  color: active ? "var(--on-emerald)" : undefined,
                  borderColor: active ? "var(--yellow)" : undefined,
                  boxShadow: active
                    ? "0 8px 20px -8px color-mix(in srgb, var(--yellow) 65%, transparent)"
                    : undefined,
                }}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>

        {/* Global Class 10 / Class 12 Scope Selector Pills */}
        <div
          className="tch-chips"
          role="group"
          aria-label="Filter by CBSE Class Level"
          style={{ marginTop: "-0.35rem" }}
        >
          {(
            [
              { id: "all", label: "All Classes (10 & 12)", badge: "10+12" },
              { id: "10", label: "Class 10 Only", badge: "CBSE 10" },
              { id: "12", label: "Class 12 Only", badge: "CBSE 12" },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              className="tch-chip"
              aria-pressed={classFilter === c.id}
              onClick={() => setClassFilter(c.id)}
            >
              <span>{c.label}</span>
              <small className="tch-chip-count">{c.badge}</small>
            </button>
          ))}
        </div>

        {/* Active Module Content */}
        <div className="tch-content">{children}</div>
      </div>
    </AdminClassContext.Provider>
  );
}
