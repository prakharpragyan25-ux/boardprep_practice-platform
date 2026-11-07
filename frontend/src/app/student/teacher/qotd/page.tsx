"use client";

import Icon from "@/components/Icon";
import CardDoodle from "@/components/CardDoodle";
import { dayLabel, scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

const DAYS = 5;
type Slot = { question: string; answer: string };
const blank = (): Slot[] => Array.from({ length: DAYS }, () => ({ question: "", answer: "" }));

/* Plan the Question of the Day up to five days ahead, each with its correct answer. */
export default function QotdPage() {
  const { sel } = useClassChoice();
  const [all, setAll, ready] = useStored<Record<string, Slot[]>>("boardprep.teacher.qotd", {});
  if (!ready) return null;
  const slots = all[sel] ?? blank();
  const setSlot = (i: number, patch: Partial<Slot>) =>
    setAll({ ...all, [sel]: slots.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  const filled = slots.filter((s) => s.question.trim() && s.answer.trim()).length;

  return (
    <section className="card tinted a-emerald has-doodle tch-block">
      <CardDoodle name="bulb" />
      <div className="tch-block-head">
        <span className="offer-ico">
          <Icon name="questions" size={22} />
        </span>
        <div>
          <h2>Question of the Day</h2>
          <p className="muted tch-lead">
            Plan up to five days ahead for {scopeText(sel)}. Each day needs a question and the correct answer.{" "}
            <strong>{filled} of {DAYS} days ready.</strong>
          </p>
        </div>
      </div>
      <div className="tch-slots">
        {slots.map((s, i) => {
          const done = Boolean(s.question.trim() && s.answer.trim());
          return (
            <fieldset key={i} className={`tch-slot ${done ? "ready" : ""}`}>
              <legend>
                {dayLabel(i)} {done && <span className="tch-tag ok">Ready</span>}
              </legend>
              <label className="tch-label" htmlFor={`q-${i}`}>
                Question
              </label>
              <textarea
                id={`q-${i}`}
                className="tch-input"
                rows={2}
                value={s.question}
                onChange={(e) => setSlot(i, { question: e.target.value })}
                placeholder="Type the question"
              />
              <label className="tch-label" htmlFor={`a-${i}`}>
                Correct answer
              </label>
              <textarea
                id={`a-${i}`}
                className="tch-input"
                rows={2}
                value={s.answer}
                onChange={(e) => setSlot(i, { answer: e.target.value })}
                placeholder="Type the correct answer"
              />
            </fieldset>
          );
        })}
      </div>
      <p className="notice" role="status">
        Saved on this device only for now. Students will not see these until the backend is connected.
      </p>
    </section>
  );
}
