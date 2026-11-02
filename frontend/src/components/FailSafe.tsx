"use client";

import "@/styles/failsafe.css";

/*
 * One friendly screen for everything that can go wrong: no connection, a page that failed to load,
 * a page that does not exist. Plain markup and no network calls, so it still works when things are broken.
 */
export default function FailSafe({
  mascot = "study",
  title,
  message,
  tips,
  code,
  status,
  children,
}: {
  mascot?: "study" | "idea";
  title: string;
  message: string;
  tips?: string[];
  code?: string;
  status?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="fs-page">
      <section className="fs-card" role="alert" aria-live="polite">
        <div className="fs-art">
          {mascot === "study" ? (
            <img src="/mascot-study.webp" width={640} height={542} alt="" />
          ) : (
            <img src="/mascot-idea.webp" width={263} height={520} alt="" />
          )}
        </div>
        <h1 className="fs-title">{title}</h1>
        <p className="fs-text">{message}</p>
        <div className="fs-actions">{children}</div>
        {status !== undefined && <p className="fs-status">{status}</p>}
        {tips && (
          <ul className="fs-tips">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        {code && <p className="fs-code">Error code: {code}</p>}
      </section>
    </main>
  );
}
