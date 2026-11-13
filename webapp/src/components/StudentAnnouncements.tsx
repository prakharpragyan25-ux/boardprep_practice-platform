"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import CardDoodle from "@/components/CardDoodle";
import {
  ANNOUNCEMENTS_SYNC_EVENT,
  loadLocalAnnouncements,
  loadStudentAnnouncements,
  matchesClassFilter,
  type Announcement,
} from "@/lib/announcements";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export default function StudentAnnouncements({ classLevel }: { classLevel: 10 | 12 }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>(() => {
    const nowMs = Date.now();
    return loadLocalAnnouncements().filter((item) => {
      if (!item.isActive) return false;
      if (item.expiresAt) {
        const expMs = new Date(item.expiresAt).getTime();
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }
      return matchesClassFilter(item.targetClasses, classLevel);
    });
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchAnnouncements = async () => {
      try {
        const list = await loadStudentAnnouncements(classLevel, (synced) => {
          if (!cancelled) {
            setAnnouncements(synced);
            setLoading(false);
          }
        });
        if (!cancelled) {
          setAnnouncements(list);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    };

    fetchAnnouncements();

    const interval = setInterval(fetchAnnouncements, 60_000);

    const onSync = () => {
      fetchAnnouncements();
    };
    window.addEventListener(ANNOUNCEMENTS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);

    let channel: any = null;
    if (supabaseConfigured) {
      try {
        channel = supabase()
          .channel("student-announcements-sync")
          .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () => {
            fetchAnnouncements();
          })
          .subscribe();
      } catch {
        // ignore
      }
    }

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener(ANNOUNCEMENTS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
      if (channel) {
        try {
          supabase().removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
  }, [classLevel]);

  if (loading && announcements.length === 0) return null;
  if (announcements.length === 0) return null;

  return (
    <section aria-labelledby="announcements-title" style={{ marginTop: "0.4rem" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.6rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{ color: "var(--yellow)", display: "inline-flex" }}>
            <Icon name="megaphone" size={20} />
          </span>
          <h2 id="announcements-title" style={{ fontSize: "1.2rem", margin: 0, fontWeight: 700 }}>
            Announcements
          </h2>
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 800,
              padding: "2px 8px",
              borderRadius: "999px",
              background: "color-mix(in srgb, var(--yellow) 18%, transparent)",
              color: "var(--yellow)",
              letterSpacing: "0.3px",
            }}
          >
            {announcements.length} new
          </span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {announcements.map((item) => {
          const isUrgent = item.priority === "urgent";
          const isLow = item.priority === "low";
          const cardTone = isUrgent ? "a-copper" : isLow ? "a-sand" : "a-blue";

          const formattedDate = new Date(item.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          });

          const expiryText = item.expiresAt
            ? `Expires ${new Date(item.expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
            : null;

          return (
            <article
              key={item.id}
              className={`card tinted ${cardTone} has-doodle`}
              style={{
                padding: "1.1rem 1.3rem",
                borderRadius: "16px",
                position: "relative",
                overflow: "hidden",
                borderLeft: isUrgent ? "4px solid var(--crimson, #e05252)" : item.isPinned ? "4px solid var(--yellow)" : undefined,
              }}
            >
              <CardDoodle name={isUrgent ? "bulb" : "wave"} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.6rem", flexWrap: "wrap", marginBottom: "0.45rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  {item.isPinned && (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.25rem",
                        fontSize: "0.7rem",
                        fontWeight: 800,
                        textTransform: "uppercase",
                        padding: "2px 7px",
                        borderRadius: "5px",
                        background: "color-mix(in srgb, var(--yellow) 25%, transparent)",
                        color: "var(--yellow)",
                        border: "1px solid color-mix(in srgb, var(--yellow) 40%, transparent)",
                      }}
                    >
                      📌 Pinned
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: "0.7rem",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      padding: "2px 7px",
                      borderRadius: "5px",
                      letterSpacing: "0.5px",
                      background: isUrgent
                        ? "color-mix(in srgb, var(--crimson, #e05252) 20%, transparent)"
                        : isLow
                        ? "color-mix(in srgb, var(--sand-tone, #c4a482) 20%, transparent)"
                        : "color-mix(in srgb, var(--emerald) 20%, transparent)",
                      color: isUrgent ? "var(--crimson, #e05252)" : isLow ? "var(--sand-tone, #c4a482)" : "var(--emerald)",
                      border: `1px solid ${
                        isUrgent
                          ? "color-mix(in srgb, var(--crimson, #e05252) 40%, transparent)"
                          : isLow
                          ? "color-mix(in srgb, var(--sand-tone, #c4a482) 40%, transparent)"
                          : "color-mix(in srgb, var(--emerald) 40%, transparent)"
                      }`,
                    }}
                  >
                    {isUrgent ? "🔥 Urgent" : isLow ? "Notice" : "Update"}
                  </span>
                </div>
                <time style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }} dateTime={item.createdAt}>
                  {formattedDate}
                </time>
              </div>

              <h3 style={{ fontSize: "1.1rem", margin: "0 0 0.4rem", fontWeight: 700, color: "var(--ink-soft)" }}>
                {item.title}
              </h3>

              <p style={{ margin: "0 0 0.65rem", fontSize: "0.92rem", lineHeight: 1.5, color: "var(--ink-muted)", whiteSpace: "pre-wrap" }}>
                {item.content}
              </p>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem", color: "var(--ink-muted)", borderTop: "1px solid color-mix(in srgb, var(--ink) 8%, transparent)", paddingTop: "0.5rem" }}>
                <span>From: <strong>{item.authorName}</strong></span>
                {expiryText && <span>{expiryText}</span>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
