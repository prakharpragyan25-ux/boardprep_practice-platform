"use client";

import { useLayoutEffect, type RefObject } from "react";
import { gsap } from "gsap";

/*
 * Basic GSAP entrance for the Study screen, played on every load or reload:
 * the top sections fade up one after another and the practice cards pop in. The title is ReactBits Split Text,
 * the subtitle is Text Type, and the lower cards are Animated Content that plays as they scroll into view.
 * Skipped when the student asks for reduced motion. Everything is reverted on unmount.
 */
export function useDashboardIntro(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.ticker.lagSmoothing(0); // real-time clock: a slow or busy device still finishes the intro on schedule
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".sd > :not(.sd-head):not(.sd-grid):not(.rb-scroll)", { opacity: 0, y: 22, duration: 0.65, stagger: 0.12, clearProps: "all" }, 0.1)
        .from(".sd-offers > *", { opacity: 0, y: 16, scale: 0.92, duration: 0.5, stagger: 0.09, ease: "back.out(1.6)", clearProps: "all" }, "-=0.6");
    }, el);
    return () => ctx.revert();
  }, [root]);
}
