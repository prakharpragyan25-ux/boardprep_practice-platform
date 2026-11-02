"use client";

import { useEffect } from "react";

/*
 * Registers the small service worker (public/sw.js) that shows the offline page when a page cannot be fetched.
 * Only in the real build. In development it removes any old worker, so it cannot serve stale files.
 */
export default function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* no offline page, the app still works */
      });
    } else {
      navigator.serviceWorker.getRegistrations().then((list) => list.forEach((r) => r.unregister()));
      if ("caches" in window) caches.keys().then((keys) => keys.filter((k) => k.startsWith("boardprep-")).forEach((k) => caches.delete(k)));
    }
  }, []);
  return null;
}
