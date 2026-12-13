"use client";

import { useEffect } from "react";
import { loadGsap } from "@/lib/fx";
import { shouldSkipMotion } from "@/lib/lite";

/*
 * The landing page's moving parts, all with GSAP (loaded on demand, skipped for reduced motion and lite mode):
 *  - [data-float]    the mascots and shapes bob gently
 *  - [data-parallax] things drift at their own speed while the page scrolls (the value is the travel in px)
 *  - .land-marquee-track  the strip of features slides sideways forever
 *  - .land-pitch li  the pitch cards tilt toward the pointer
 */
export default function LandingFx() {
  useEffect(() => {
    if (shouldSkipMotion()) return;
    let cancelled = false;
    let ctx: { revert: () => void } | null = null;

    void loadGsap().then(({ gsap }) => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-float]").forEach((el, i) => {
          gsap.to(el, {
            y: i % 2 ? 12 : -12,
            rotation: i % 2 ? 2.5 : -2.5,
            duration: 2.4 + (i % 3) * 0.5,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
          const travel = Number(el.dataset.parallax) || 60;
          gsap.fromTo(
            el,
            { y: -travel / 2 },
            {
              y: travel / 2,
              ease: "none",
              scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.6 },
            },
          );
        });

        const track = document.querySelector<HTMLElement>(".land-marquee-track");
        if (track) {
          const half = track.scrollWidth / 2;
          gsap.to(track, { x: -half, duration: 38, ease: "none", repeat: -1 });
        }

        document.querySelectorAll<HTMLElement>(".land-pitch li").forEach((card) => {
          const rx = gsap.quickTo(card, "rotationX", { duration: 0.4, ease: "power3.out" });
          const ry = gsap.quickTo(card, "rotationY", { duration: 0.4, ease: "power3.out" });
          gsap.set(card, { transformPerspective: 700 });
          card.addEventListener("pointermove", (e) => {
            if ((e as PointerEvent).pointerType === "touch") return;
            const r = card.getBoundingClientRect();
            ry(((e.clientX - r.left) / r.width - 0.5) * 9);
            rx(-((e.clientY - r.top) / r.height - 0.5) * 9);
          });
          card.addEventListener("pointerleave", () => {
            rx(0);
            ry(0);
          });
        });
      });
    });

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, []);

  return null;
}
