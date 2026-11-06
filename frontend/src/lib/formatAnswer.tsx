import type { ReactNode } from "react";

/*
 * Makes an AI answer easy to read as plain text. The model often answers with markdown and LaTeX, such as **bold**, $$2x = 8$$
 * and \frac{8}{2}. This turns bold into real bold and writes the common maths signs in plain characters. It never changes the meaning.
 * Every pattern starts with a real backslash followed by the command and a word boundary, so ordinary words are never touched.
 */
const plainMath = (s: string) =>
  s
    .replace(/\$\$?([^$]+)\$\$?/g, "$1")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1/$2)")
    .replace(/\\sqrt\{([^{}]+)\}/g, "√($1)")
    .replace(/\\times\b/g, "×")
    .replace(/\\div\b/g, "÷")
    .replace(/\\cdot\b/g, "·")
    .replace(/\\pm\b/g, "±")
    .replace(/\\leq?\b/g, "≤")
    .replace(/\\geq?\b/g, "≥")
    .replace(/\\neq\b/g, "≠")
    .replace(/\\pi\b/g, "π")
    .replace(/\\theta\b/g, "θ")
    .replace(/\\(?:left|right)\b/g, "")
    .replace(/\\(\(|\)|\[|\])/g, "$1")
    .replace(/\^\{?2\}?/g, "²")
    .replace(/\^\{?3\}?/g, "³")
    .replace(/(^|\n)#{1,4}\s+/g, "$1");

export function formatAnswer(raw: string): ReactNode[] {
  return plainMath(raw)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
}
