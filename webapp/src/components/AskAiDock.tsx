"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import {
  askTutor,
  adminStarterQuestions,
  starterQuestions,
  teacherStarterQuestions,
  type TutorUserRole,
} from "@/lib/tutor";
import { formatAnswer } from "@/lib/formatAnswer";
import { useClassLevel } from "@/lib/useClassLevel";

const MIN = 10;
const MAX = 600;

type Msg = { id: number; from: "me" | "tutor"; text: string; error?: boolean };
let counter = 0;

/*
 * Ask AI, from anywhere, without leaving the page. Two helpers sit on every signed-in page:
 *  1. A round button in the corner. Tap it and a large chat panel opens over the page. Ask there and the answer appears there.
 *  2. When the user selects text on the page (a question, a paragraph), a small "Ask AI about this" chip appears next to it.
 *     Tap it and the panel opens and asks that text straight away.
 * Students are study-only; teachers get website help, and admins also get admin-panel guidance within their permissions.
 */
export default function AskAiDock() {
  const path = usePathname() ?? "";
  const session = useSession();
  const [classLevel] = useClassLevel();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [thinking, setThinking] = useState(false);
  const [picked, setPicked] = useState<{ text: string; x: number; y: number } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const run = useRef(0);
  const chip = useRef<{ range: Range; text: string } | null>(null);

  const isAdmin = session.role === "admin" || Boolean(session.admin);
  const isAdminAssistant = isAdmin && path.startsWith("/admin");
  const isTeacher =
    session.role === "teacher" || (isAdmin && !path.startsWith("/student"));
  const effectiveRole: TutorUserRole = isAdminAssistant
    ? "admin"
    : isTeacher
    ? "teacher"
    : "student";

  const hidden =
    path.startsWith("/student/ai-chat") ||
    path.startsWith("/teacher/ai-chat") ||
    path.startsWith("/student/tests/");

  const starters = isAdminAssistant
    ? adminStarterQuestions(4)
    : isTeacher
    ? teacherStarterQuestions(4)
    : starterQuestions(classLevel, 3);

  function ask(raw: string) {
    const q = raw.trim().slice(0, MAX);
    if (!q || thinking) return;
    setOpen(true);
    setPicked(null);
    chip.current = null;
    setText("");
    setNote("");
    setMsgs((m) => [...m, { id: ++counter, from: "me", text: q }]);
    setThinking(true);
    const mine = ++run.current;
    askTutor(q, classLevel, effectiveRole)
      .then((r) => run.current === mine && setMsgs((m) => [...m, { id: ++counter, from: "tutor", text: r.text }]))
      .catch((e: unknown) => run.current === mine && setMsgs((m) => [...m, { id: ++counter, from: "tutor", text: e instanceof Error ? e.message : "The AI tutor could not answer. Please try again.", error: true }]))
      .finally(() => run.current === mine && setThinking(false));
  }

  // a chip next to selected text
  useEffect(() => {
    if (hidden) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;

    // keep the chip pinned to the selected text, and hide it once that text scrolls off screen
    const place = () => {
      const pickedRange = chip.current;
      if (!pickedRange) return;
      const { range, text } = pickedRange;
      if (!range.commonAncestorContainer.isConnected) {
        chip.current = null;
        setPicked(null);
        return;
      }
      const r = range.getBoundingClientRect();
      const vv = window.visualViewport;
      const viewTop = vv?.offsetTop ?? 0;
      const viewBottom = viewTop + (vv?.height ?? window.innerHeight);
      if (r.bottom <= viewTop || r.top >= viewBottom) {
        setPicked(null);
        return;
      }
      const x = Math.min(Math.max(r.left + r.width / 2, 80), window.innerWidth - 80);
      const y = r.top < 70 ? r.bottom + 54 : r.top - 10;
      setPicked({ text, x, y: Math.min(y, viewBottom - 8) });
    };

    const check = () => {
      const sel = window.getSelection();
      const value = sel?.toString().replace(/\s+/g, " ").trim() ?? "";
      const anchor = sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement;
      if (!sel || sel.rangeCount === 0 || value.length < MIN || value.length > MAX || anchor?.closest("input, textarea, [contenteditable], .ask-dock, .ask-sheet")) {
        chip.current = null;
        setPicked(null);
        return;
      }
      chip.current = { range: sel.getRangeAt(0).cloneRange(), text: value };
      place();
    };
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(check, 180);
    };
    const follow = () => {
      if (!chip.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    document.addEventListener("selectionchange", later);
    // capture catches scrolling inside inner containers too, not just the page itself
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    window.visualViewport?.addEventListener("scroll", follow);
    window.visualViewport?.addEventListener("resize", follow);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", later);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      window.visualViewport?.removeEventListener("scroll", follow);
      window.visualViewport?.removeEventListener("resize", follow);
    };
  }, [hidden]);

  // a new page means a new selection: never carry the chip across a route change
  useEffect(() => {
    chip.current = null;
    setPicked(null);
  }, [path]);

  // the open panel: focus the box, close on Escape, stop the page behind from scrolling
  useEffect(() => {
    if (!open) return;
    area.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = before;
    };
  }, [open]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [msgs, thinking, open]);

  async function paste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        setText(clip.trim().slice(0, MAX));
        setNote("");
      } else setNote("The clipboard is empty. Copy a question first.");
    } catch {
      setNote("Your browser did not allow pasting. Press and hold in the box, then paste.");
    }
  }

  if (hidden) return null;

  return (
    <>
      {picked && !open && (
        <button type="button" className="ask-chip" style={{ left: picked.x, top: picked.y }} onMouseDown={(e) => e.preventDefault()} onClick={() => ask(picked.text)}>
          Ask AI about this
        </button>
      )}

      {open && <div className="ask-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      {open && (
        <section className="ask-sheet" role="dialog" aria-modal="true" aria-label="Ask the AI tutor">
          <header className="ask-head">
            <div>
              <strong>Ask AI</strong>
              <small>
                {isTeacher
                  ? isAdminAssistant
                    ? "Admin Assistant • Teacher tools & Admin panel guidance"
                    : "Teacher Assistant • Ask anything & website help"
                  : `Class ${classLevel} • Study Questions Only`}
              </small>
            </div>
            <div className="ask-head-actions">
              <Link
                href={
                  isAdminAssistant
                    ? "/teacher/ai-chat?assistant=admin"
                    : isTeacher
                    ? "/teacher/ai-chat"
                    : "/student/ai-chat"
                }
                className="ask-full"
                onClick={() => setOpen(false)}
              >
                Open full chat
              </Link>
              <button type="button" className="ask-close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </div>
          </header>

          <div className="ask-log" ref={log} role="log" aria-live="polite">
            {msgs.length === 0 && (
              <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <p className="muted ask-empty" style={{ margin: 0 }}>
                  {isTeacher
                    ? isAdminAssistant
                      ? "Ask about subject concepts, teacher tools, or admin tasks like managing users, curriculum, announcements, and storage."
                      : "Ask anything — subject concepts, question ideas, or help with the website (like where to upload revision PDFs, publish mock tests, or schedule Question of the Day)."
                    : "Ask any study-related question, or copy a question from a paper or book and paste it below. You stay on this page."}
                </p>
                {starters.length > 0 && (
                  <div className="chips" style={{ justifyContent: "center" }}>
                    {starters.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="chip chip-btn"
                        onClick={() => ask(q)}
                        disabled={thinking}
                      >
                        {q.length > 56 ? `${q.slice(0, 53)}...` : q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {msgs.map((m) => (
              <div key={m.id} className={`bubble ${m.from}${m.error ? " error" : ""}`}>
                <span className="sr-only">{m.from === "me" ? "You: " : "AI tutor: "}</span>
                {m.from === "tutor" && !m.error ? formatAnswer(m.text) : m.text}
              </div>
            ))}
            {thinking && <div className="bubble tutor thinking">Thinking...</div>}
          </div>

          <div className="ask-compose">
            <label htmlFor="ask-dock-text" className="sr-only">Your question</label>
            <textarea
              id="ask-dock-text"
              ref={area}
              className="textarea ask-text"
              rows={3}
              maxLength={MAX}
              value={text}
              placeholder={
                isTeacher
                  ? isAdminAssistant
                    ? "Ask about teacher tools or admin-panel guidance..."
                    : "Ask anything or ask for website help (e.g., where to upload revision PDFs)..."
                  : "Paste or type a study-related question..."
              }
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  ask(text);
                }
              }}
            />
            {note && <p className="muted ask-note" role="status">{note}</p>}
            <div className="ask-row">
              <button type="button" className="btn btn-ghost" onClick={paste}>Paste</button>
              <button type="button" className="btn btn-primary" onClick={() => ask(text)} disabled={thinking || !text.trim()}>Ask AI</button>
            </div>
          </div>
        </section>
      )}

      {!open && (
        <div className="ask-dock">
          <button type="button" className="ask-fab" aria-label="Ask AI" onClick={() => setOpen(true)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 4l1.8 4.6L16.5 10l-4.7 1.4L10 16l-1.8-4.6L3.5 10l4.7-1.4zM18 14l.9 2.1L21 17l-2.1.9L18 20l-.9-2.1L15 17l2.1-.9z" />
            </svg>
            <span className="ask-label">Ask AI</span>
          </button>
        </div>
      )}
    </>
  );
}
