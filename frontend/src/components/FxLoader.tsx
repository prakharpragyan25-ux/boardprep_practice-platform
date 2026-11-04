"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// GSAP and its effects load after the page is already usable, so they never slow the first screen down.
const FxLayer = dynamic(() => import("@/components/FxLayer"), { ssr: false });

export default function FxLoader() {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const id = idle ? idle(() => setGo(true), { timeout: 1500 }) : window.setTimeout(() => setGo(true), 400);
    return () => {
      if (!idle) clearTimeout(id);
    };
  }, []);
  return go ? <FxLayer /> : null;
}
