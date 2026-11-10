"use client";

import { useEffect } from "react";
import { CACHE_SYNC_EVENT } from "@/lib/clientCache";

/*
 * Registers the service worker (public/sw.js) that provides Stale-While-Revalidate
 * page & API caching and offline fallback, and forwards background sync events to the UI.
 */
export default function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => {
        /* service worker unavailable, client-side SWR cache still works */
      });

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "BOARDPREP_SWR_SYNCED") {
        window.dispatchEvent(
          new CustomEvent(CACHE_SYNC_EVENT, {
            detail: {
              key: "sw:sync",
              url: event.data.url,
              kind: event.data.kind,
              updatedAt: event.data.timestamp ?? Date.now(),
            },
          })
        );
      }
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);
  return null;
}
