"use client";

import { useEffect, useState, type ReactNode } from "react";

/* Draws its children only after the page has loaded. The ReactBits folder and book choose their colours in the browser,
   so drawing them on the server would flash the default blue first. */
export default function ClientOnly({ children, height = 0 }: { children: ReactNode; height?: number }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? <>{children}</> : <div style={{ minHeight: height }} aria-hidden="true" />;
}
