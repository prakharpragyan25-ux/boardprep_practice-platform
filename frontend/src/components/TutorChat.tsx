"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import ClassNote from "@/components/ClassNote";
import { useClassLevel } from "@/lib/useClassLevel";
import { askTutor, clearTutorHistory, loadTutorHistory, starterQuestions } from "@/lib/tutor";
import PromptBar from "@/components/reactbits/PromptBar/PromptBar";

type Msg = { id: string; from: "me" | "tutor"; text: string; matched?: boolean };

const MAX_KEPT = 60;
const key = (userId: string) => `boardprep.chat.${userId}`;
const makeId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export default function TutorChat() {
  const session = useSession();
  const [classLevel] = useClassLevel();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [ready, setReady] = useState(false);
  const [thinking, setThinking] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const [serverStarters, setServerStarters] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const run = useRef(0); // bumped to ignore a reply the student stopped waiting for

  useEffect(() => {
    let cancelled = false;
    try {
      const raw = localStorage.getItem(key(session.userId));
      const list = raw ? (JSON.parse(raw) as Msg[]) : [];
      if (Array.isArray(list)) setMsgs(list);
    } catch {
      /* start empty */
    }
    setReady(true);
    // With a live session the saved chat on the server wins over this device's copy.
    loadTutorHistory(classLevel)
      .then((h) => {
        if (cancelled || !h) return;
        setMsgs(h.messages.map((m) => ({ id: m.id, from: m.from, text: m.text, matched: m.matched })));
        setServerStarters(h.starters);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      run.current++;
    };
    // classLevel only picks the starter questions, so changing it should not reload the chat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.userId]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key(session.userId), JSON.stringify(msgs.slice(-MAX_KEPT)));
    } catch {
      /* not remembered */
    }
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [msgs, ready, session.userId]);

  function send(raw: string) {
    const question = raw.trim();
    if (!question || thinking) return;
    setMsgs((m) => [...m, { id: makeId(), from: "me", text: question }]);
    setThinking(true);
    setError("");
    const mine = ++run.current;
    askTutor(question, classLevel)
      .then((reply) => {
        if (run.current !== mine) return;
        setMsgs((m) => [...m, { id: makeId(), from: "tutor", text: reply.text, matched: reply.matched }]);
      })
      .catch((e) => {
        if (run.current !== mine) return;
        setError(e instanceof Error ? e.message : "The tutor could not answer. Try again.");
      })
      .finally(() => {
        if (run.current === mine) setThinking(false);
      });
  }

  function clearChat() {
    setMsgs([]);
    clearTutorHistory().catch(() => setError("Could not clear the saved chat. Try again."));
  }

  const starters = serverStarters ?? starterQuestions(classLevel);

  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>Ask AI</h1>
        <p style={{ margin: 0 }}>Ask a question from your syllabus and get help step by step.</p>
        <ClassNote classLevel={classLevel} />
      </div>

      <p className="notice">
        Answers come from the AI tutor when you are signed in, and from the sample questions in demo mode or offline. The tutor says so when it has nothing, and it will not guess.
      </p>

      <section className="card chat" aria-label="Chat with the tutor">
        <div className="chat-log" ref={log} role="log" aria-live="polite">
          {ready && msgs.length === 0 && <p className="muted">No messages yet. Type a question below, or tap one of the starters.</p>}
          {msgs.map((m) => (
            <div key={m.id} className={`bubble ${m.from}`}>
              <span className="sr-only">{m.from === "me" ? "You: " : "Tutor: "}</span>
              {m.text}
              {m.from === "tutor" && m.matched === false && (
                <>
                  {" "}
                  <Link href="/student/doubts">Save it as a doubt for a teacher</Link>
                </>
              )}
            </div>
          ))}
          {thinking && <div className="bubble tutor">Thinking...</div>}
          {error && (
            <div className="bubble tutor error" role="alert">
              {error}
            </div>
          )}
        </div>

        {starters.length > 0 && (
          <div className="chips" aria-label="Starter questions">
            {starters.map((q) => (
              <button key={q} type="button" className="chip chip-btn" onClick={() => send(q)} disabled={thinking}>
                {q.length > 60 ? `${q.slice(0, 57)}...` : q}
              </button>
            ))}
          </div>
        )}

        <PromptBar
          placeholder="Ask a question from your syllabus"
          sources={[
            { key: "maths", name: "Maths", description: "Ask about a Maths chapter" },
            { key: "science", name: "Science", description: "Ask about a Science chapter" },
          ]}
          commands={[
            { key: "explain", name: "/explain", description: "A plain-language walkthrough" },
            { key: "steps", name: "/steps", description: "Show the solution step by step" },
          ]}
          models={[]}
          efforts={[]}
          busy={thinking}
          onSend={(text) => send(text)}
          onStop={() => {
            run.current++;
            setThinking(false);
          }}
          width={720}
          background="var(--surface)"
          color="var(--ink)"
          menuBackground="var(--surface)"
          sparkColor="#ea8b4f"
          className="tutor-bar"
        />
        {msgs.length > 0 && (
          <button type="button" className="btn btn-ghost small" style={{ alignSelf: "flex-start" }} onClick={clearChat}>
            Clear chat
          </button>
        )}
      </section>
    </div>
  );
}
