"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const timeout = window.setTimeout(() => router.replace("/login"), 2500);
    return () => window.clearTimeout(timeout);
  }, [router]);

  return (
    <main className="splash" aria-label="BoardPrep loading screen" aria-busy="true">
      <Logo size="splash" />
      <p className="splash-tag">Practise the board paper before the board paper.</p>
      <div
        className="splash-bar"
        role="progressbar"
        aria-label="Loading sign-in screen"
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div />
      </div>
      <small style={{ color: "var(--ink-muted)" }}>Class 10 and Class 12</small>
    </main>
  );
}
