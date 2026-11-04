import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Rule = { selector: string; setup: (el: HTMLElement) => void; seen: WeakSet<Element> };
const rules = new Set<Rule>();
let watcher: MutationObserver | null = null;

const apply = (rule: Rule, root: ParentNode) => {
  const run = (el: Element) => {
    if (rule.seen.has(el)) return;
    rule.seen.add(el);
    rule.setup(el as HTMLElement);
  };
  if (root instanceof Element && root.matches(rule.selector)) run(root);
  root.querySelectorAll(rule.selector).forEach(run);
};

/**
 * Runs `setup` once for every element that matches `selector`, now and whenever React adds a new one later.
 * One file can then own many small GSAP effects without touching every component. All rules share ONE MutationObserver,
 * so many effects cost no more to watch than one. Returns a cleanup function.
 */
export function onAppear(selector: string, setup: (el: HTMLElement) => void): () => void {
  const rule: Rule = { selector, setup, seen: new WeakSet() };
  rules.add(rule);
  apply(rule, document);
  if (!watcher) {
    watcher = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (n instanceof Element) rules.forEach((rl) => apply(rl, n));
        });
      }
    });
    watcher.observe(document.body, { childList: true, subtree: true });
  }
  return () => {
    rules.delete(rule);
    if (rules.size === 0 && watcher) {
      watcher.disconnect();
      watcher = null;
    }
  };
}

/** GSAP confetti: small coloured pieces fly out of a point and fall away. Used when a test is passed. */
export function burst(x: number, y: number, colors: string[], count = 26) {
  if (prefersReducedMotion()) return;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    piece.className = "fx-burst";
    piece.style.background = colors[i % colors.length];
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
    document.body.appendChild(piece);
    const angle = Math.random() * Math.PI * 2;
    const power = 90 + Math.random() * 190;
    gsap
      .timeline({ onComplete: () => piece.remove() })
      .to(piece, { x: Math.cos(angle) * power, y: Math.sin(angle) * power - 60, rotation: Math.random() * 540 - 270, duration: 0.7, ease: "power3.out" })
      .to(piece, { y: "+=160", opacity: 0, duration: 0.8, ease: "power1.in" }, 0.55);
  }
}
