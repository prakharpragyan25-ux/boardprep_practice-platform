"use client";

import { useEffect, useMemo, useState } from "react";
import { CATALOG_EVENT, loadCatalog, staticCatalog, type Catalog } from "./catalog";

/** Questions and tests, merged with what teachers changed. `ready` turns true once browser data is loaded. */
export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog>(staticCatalog);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setCatalog(loadCatalog());
      setReady(true);
    };
    refresh();
    window.addEventListener(CATALOG_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CATALOG_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return useMemo(() => {
    const q = new Map(catalog.questions.map((x) => [x.id, x]));
    const t = new Map(catalog.tests.map((x) => [x.id, x]));
    return {
      ...catalog,
      ready,
      questionById: (id: string) => q.get(id),
      testById: (id: string) => t.get(id),
    };
  }, [catalog, ready]);
}