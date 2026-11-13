"use client";

import { useEffect, type RefObject } from "react";
import { shouldSkipMotion } from "@/lib/lite";
import { loadGsap } from "@/lib/fx";

/*
 * Basic GSAP entrance for the Study screen, played on every load or reload:
 * Dynamically imports GSAP inside useEffect so initial hydration is never blocked.
 * Skipped when Lite Mode or reduced motion is enabled.
 */
export function useDashboardIntro(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || shouldSkipMotion()) return;

    let cancelled = false;
    let ctx: { revert: () => void } | null = null;

    void loadGsap().then(({ gsap }) => {
      if (cancelled || !root.current || shouldSkipMotion()) return;
      gsap.ticker.lagSmoothing(0);
      ctx = gsap.context(() => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(
          ".sd > :not(.sd-head):not(.sd-grid):not(.rb-scroll)",
          { opacity: 0, y: 22, duration: 0.65, stagger: 0.12, clearProps: "all" },
          0.1
        ).from(
          ".sd-offers > *",
          {
            opacity: 0,
            y: 16,
            scale: 0.92,
            duration: 0.5,
            stagger: 0.09,
            ease: "back.out(1.6)",
            clearProps: "all",
          },
          "-=0.6"
        );
      }, root.current);
    });

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [root]);
}
