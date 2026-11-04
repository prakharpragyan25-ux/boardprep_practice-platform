"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import "@/styles/study-tools.css";
import { useSession } from "@/components/session";
import ClassNote from "@/components/ClassNote";
import { useClassLevel } from "@/lib/useClassLevel";
import { askTutor, starterQuestions } from "@/lib/tutor";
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
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key(session.userId));
      const list = raw ? (JSON.parse(raw) as Msg[]) : [];
      if (Array.isArray(list)) setMsgs(list);
    } catch {
      /* start empty */
    }
    setReady(true);
    return () => clearTimeout(timer.current);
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
    timer.current = setTimeout(() => {
      const reply = askTutor(question, classLevel);
      setMsgs((m) => [...m, { id: makeId(), from: "tutor", text: reply.text, matched: reply.matched }]);
      setThinking(false);
    }, 600);
  }

  const starters = starterQuestions(classLevel);

  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <div>
        <h1 style={{ fontSize: "1.8rem" }}>Ask AI</h1>
        <p style={{ margin: 0 }}>Ask a question from your syllabus and get help step by step.</p>
        <ClassNote classLevel={classLevel} />
      </div>

      <p className="notice">
        The AI tutor is not connected yet. For now it shows the explanation of a matching sample question, and it says so when it has nothing.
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
          {thinking && <div className="bubble tutor">Looking through the sample questions...</div>}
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
            clearTimeout(timer.current);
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
          <button type="button" className="btn btn-ghost small" style={{ alignSelf: "flex-start" }} onClick={() => setMsgs([])}>
            Clear chat
          </button>
        )}
      </section>
    </div>
  );
}
