"use client";

import { useEffect, useState } from "react";
import PaperBrowser from "@/components/PaperBrowser";
import { fetchPapers, type Paper } from "@/lib/papers";

export default function PyqPage() {
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPapers()
      .then(setPapers)
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Could not load the papers.");
        setPapers([]);
      });
  }, []);

  if (papers === null) return <div className="skeleton" style={{ height: 260 }} aria-busy="true" />;
  return (
    <>
      {error && <p className="notice" role="alert">{error}</p>}
      <PaperBrowser papers={papers} />
    </>
  );
}
