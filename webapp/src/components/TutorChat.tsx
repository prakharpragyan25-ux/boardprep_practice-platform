"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "@/components/session";
import ClassNote from "@/components/ClassNote";
import SyncNotice from "@/components/SyncNotice";
import { formatAnswer } from "@/lib/formatAnswer";
import { useClassLevel } from "@/lib/useClassLevel";
import {
  STUDENT_STUDY_ONLY_REPLY,
  askTutor,
  adminStarterQuestions,
  clearTutorHistory,
  loadTutorHistory,
  starterQuestions,
  teacherStarterQuestions,
  type TutorReply,
  type TutorUserRole,
} from "@/lib/tutor";
import PromptBar from "@/components/reactbits/PromptBar/PromptBar";

type Msg = {
  id: string;
  from: "me" | "tutor";
  text: string;
  matched?: boolean;
};

const MAX_KEPT = 60;
const key = (userId: string, role: TutorUserRole) => `boardprep.chat.${userId}.${role}`;
const makeId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export default function TutorChat() {
  const session = useSession();
  const pathname = usePathname() ?? "";
  const [classLevel] = useClassLevel();
  const searchParams = useSearchParams();

  const isAdmin = session.role === "admin" || Boolean(session.admin);
  const isAdminAssistant =
    isAdmin &&
    (pathname.startsWith("/admin") || searchParams?.get("assistant") === "admin");
  const isTeacher =
    session.role === "teacher" || (isAdmin && !pathname.startsWith("/student"));
  const effectiveRole: TutorUserRole = isAdminAssistant
    ? "admin"
    : isTeacher
    ? "teacher"
    : "student";

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [ready, setReady] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const [serverStarters, setServerStarters] = useState<string[] | null>(null);

  const logRef = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const prefilledRef = useRef(false);

  // Load chat history from localStorage first, then sync with server
  useEffect(() => {
    let cancelled = false;
    try {
      const raw =
        localStorage.getItem(key(session.userId, effectiveRole)) ??
        localStorage.getItem(`boardprep.chat.${session.userId}`);
      const list = raw ? (JSON.parse(raw) as Msg[]) : [];
      if (Array.isArray(list)) setMsgs(list);
    } catch {
      /* start empty */
    }
    setReady(true);

    const applyHistory = (h: Awaited<ReturnType<typeof loadTutorHistory>>) => {
      if (cancelled || !h) return;
      setMsgs(
        h.messages.map((m) => ({
          id: m.id,
          from: m.from,
          text: m.text,
          matched: m.matched,
        }))
      );
      if (h.starters?.length) setServerStarters(h.starters);
    };

    loadTutorHistory(classLevel, applyHistory, effectiveRole)
      .then(applyHistory)
      .catch(() => {});

    return () => {
      cancelled = true;
      run.current++;
    };
  }, [session.userId, classLevel, effectiveRole]);

  // Persist to local storage & auto-scroll
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(
        key(session.userId, effectiveRole),
        JSON.stringify(msgs.slice(-MAX_KEPT))
      );
    } catch {
      /* ignore */
    }
    if (logRef.current) {
      logRef.current.scrollTo({
        top: logRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [msgs, ready, session.userId, effectiveRole, thinking]);

  // Auto-prompt if query parameter is provided (e.g. from DoubtBoard)
  useEffect(() => {
    if (!ready || prefilledRef.current) return;
    const initialQuery = searchParams?.get("q") || searchParams?.get("title");
    if (initialQuery && initialQuery.trim()) {
      prefilledRef.current = true;
      sendQuestion(initialQuery.trim());
    }
  }, [ready, searchParams]);

  function sendQuestion(raw: string) {
    const question = raw.trim();
    if (!question || thinking) return;

    setMsgs((m) => [...m, { id: makeId(), from: "me", text: question }]);
    setThinking(true);
    setError("");

    const currentRun = ++run.current;

    askTutor(question, classLevel, effectiveRole)
      .then((reply: TutorReply) => {
        if (run.current !== currentRun) return;
        setMsgs((m) => [
          ...m,
          { id: makeId(), from: "tutor", text: reply.text, matched: reply.matched },
        ]);
      })
      .catch((e: unknown) => {
        if (run.current !== currentRun) return;
        setError(e instanceof Error ? e.message : "The AI tutor could not answer. Please try again.");
      })
      .finally(() => {
        if (run.current === currentRun) setThinking(false);
      });
  }

  function handleClearChat() {
    setMsgs([]);
    try {
      localStorage.removeItem(key(session.userId, effectiveRole));
      localStorage.removeItem(`boardprep.chat.${session.userId}`);
    } catch {}
    clearTutorHistory().catch(() => {
      setError("Could not clear saved chat history on the server.");
    });
  }

  const starters =
    serverStarters ??
    (isAdminAssistant
      ? adminStarterQuestions()
      : isTeacher
      ? teacherStarterQuestions()
      : starterQuestions(classLevel));

  return (
    <div className="stack" style={{ maxWidth: 760, margin: "0 auto", width: "100%" }}>
      {/* Page Header */}
      <div>
        <h1 style={{ fontSize: "1.9rem", margin: "0 0 0.4rem" }}>
          {isAdminAssistant ? "Admin AI Assistant" : isTeacher ? "AI Assistant" : "AI Tutor"}
        </h1>
        <p style={{ margin: 0, color: "var(--ink-muted)", lineHeight: 1.5 }}>
          {isAdminAssistant ? (
            <>Ask about academic topics, teacher tools, or admin-panel guidance. The assistant gives guidance; the app controls which changes your account can make.</>
          ) : isTeacher ? (
            <>
              Ask anything — subject concepts, question creation, or help navigating the website (like where to upload revision PDFs or publish mock tests). Use <code>/steps</code> or <code>/explain</code> anytime.
            </>
          ) : (
            <>
              Ask any study-related doubt, request step-by-step solutions with <code>/steps</code>, or intuitive explanations with <code>/explain</code>.
            </>
          )}
        </p>
        {!isTeacher && <ClassNote classLevel={classLevel} />}
        <SyncNotice what="tutor" />
      </div>

      {/* Main Chat Card */}
      <section className="card chat-container" aria-label="AI Tutor Chat">
        {/* Chat Scroll Log */}
        <div className="chat-log" ref={logRef} role="log" aria-live="polite">
          {/* Welcome Message */}
          {ready && msgs.length === 0 && (
            <div className="notice" style={{ margin: "0.5rem 0", lineHeight: 1.55 }}>
              <div style={{ fontWeight: 800, fontSize: "0.85rem", color: "var(--yellow)", marginBottom: "0.25rem" }}>
                {isTeacher
                  ? isAdminAssistant
                    ? "BoardPrep Admin AI Assistant"
                    : "BoardPrep Teacher AI Assistant"
                  : `BoardPrep AI Tutor • Class ${classLevel}`}
              </div>
              <p style={{ margin: 0 }}>
                {isTeacher
                  ? isAdminAssistant
                    ? `Hello ${session.displayName}! I can help with academic topics, teacher tools, and admin-panel navigation.`
                    : `Hello ${session.displayName}! You can ask me anything — from subject questions and lesson ideas to help with website features like where to upload revision PDFs, how to create mock tests, or how to schedule Question of the Day.`
                  : `Hello ${session.displayName}! I am your AI Tutor. Ask me any study-related question, academic doubt, or problem you want help with, or try one of the suggestions below.`}
              </p>
            </div>
          )}

          {/* Conversation Bubbles */}
          {msgs.map((m) => {
            const isUser = m.from === "me";
            return (
              <div key={m.id} className={`bubble ${isUser ? "me" : "tutor"}`}>
                <span className="sr-only">{isUser ? "You: " : "AI Tutor: "}</span>
                <div>{isUser ? m.text : formatAnswer(m.text)}</div>
                {!isUser &&
                  !isTeacher &&
                  m.matched === false &&
                  m.text !== STUDENT_STUDY_ONLY_REPLY && (
                    <div style={{ marginTop: "0.6rem", paddingTop: "0.5rem", borderTop: "1px solid var(--line)" }}>
                      <Link href="/student/doubts">
                        Post as a doubt for a teacher →
                      </Link>
                    </div>
                  )}
              </div>
            );
          })}

          {/* Thinking State */}
          {thinking && (
            <div className="bubble tutor thinking">
              <span>AI is thinking...</span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bubble tutor error" role="alert">
              ⚠️ {error}
            </div>
          )}
        </div>

        {/* Starter Question Chips */}
        {starters.length > 0 && (
          <div className="tutor-starters-wrap" aria-label="Starter suggestions">
            <div className="chips">
              <span className="muted" style={{ fontSize: "0.82rem", marginRight: "0.25rem" }}>
                Suggestions:
              </span>
              {starters.map((q: string) => (
                <button
                  key={q}
                  type="button"
                  className="chip chip-btn"
                  onClick={() => sendQuestion(q)}
                  disabled={thinking}
                >
                  {q.length > 64 ? `${q.slice(0, 61)}...` : q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Prompt Input Bar */}
        <div className="chat-input-wrapper">
          <PromptBar
            placeholder={
              isTeacher
                ? isAdminAssistant
                  ? "Ask about teacher tools or admin-panel guidance..."
                  : "Ask anything, or ask for help with the website (e.g. where to upload revision PDFs)..."
                : "Ask any study-related question (e.g. /steps derive quadratic formula)..."
            }
            sources={
              isTeacher
                ? [
                    { key: "website", name: "Website Help", description: "Where to upload PDFs, mocks, QOTD" },
                    { key: "maths", name: "Maths", description: "Mathematics questions" },
                    { key: "science", name: "Science", description: "Science & physics doubts" },
                  ]
                : [
                    { key: "maths", name: "Maths", description: "Mathematics questions" },
                    { key: "science", name: "Science", description: "Science & physics doubts" },
                  ]
            }
            commands={[
              { key: "steps", name: "/steps", description: "Step-by-step solution with formulas" },
              { key: "explain", name: "/explain", description: "Intuitive concept walkthrough" },
            ]}
            models={[]}
            efforts={[]}
            busy={thinking}
            onSend={(text) => sendQuestion(text)}
            onStop={() => {
              run.current++;
              setThinking(false);
            }}
            background="var(--surface)"
            color="var(--ink)"
            menuBackground="var(--surface)"
            sparkColor="#ea8b4f"
            className="tutor-bar"
          />
        </div>

        {/* Bottom Actions */}
        <div className="chat-bottom-bar">
          {msgs.length > 0 ? (
            <button
              type="button"
              className="btn btn-ghost small"
              onClick={handleClearChat}
              disabled={thinking}
            >
              Clear Session History
            </button>
          ) : (
            <span />
          )}
        </div>
      </section>
    </div>
  );
}
