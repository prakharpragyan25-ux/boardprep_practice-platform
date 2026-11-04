"use client";

import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/fx";

/* A number that counts up with a GSAP tween. */
export default function GsapNumber({ to, duration = 1.2, suffix = "" }: { to: number; duration?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.textContent = `${to}${suffix}`;
      return;
    }
    const n = { v: 0 };
    const tween = gsap.to(n, { v: to, duration, ease: "power2.out", onUpdate: () => (el.textContent = `${Math.round(n.v)}${suffix}`) });
    return () => {
      tween.kill();
    };
  }, [to, duration, suffix]);
  return <span ref={ref}>{`${to}${suffix}`}</span>;
}
