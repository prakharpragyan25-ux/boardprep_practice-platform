"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/auth";

/* Full-screen splash. After a moment it opens the app, or the sign-in screen if nobody is signed in. */
export default function Splash() {
  const router = useRouter();

  useEffect(() => {
    const id = setTimeout(() => {
      const session = getSession();
      router.replace(session ? `/${session.role}/dashboard` : "/login");
    }, 2400);
    return () => clearTimeout(id);
  }, [router]);

  return (
    <main className="splash" aria-label="BoardPrep is loading">
      <div className="splash-logo">
        Board<b>Prep</b>
      </div>
      <p className="splash-tag">
        Practise the <span className="underline-sand">board paper</span> before the board paper.
      </p>
      <div className="splash-bar" aria-hidden="true">
        <div />
      </div>
      <p className="muted">Class 10 and Class 12</p>
    </main>
  );
}