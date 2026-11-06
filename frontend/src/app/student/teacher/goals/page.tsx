"use client";

import { CLASSES, inSel, scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

/* A weekly practice goal for the class: questions per student. Students will see it as progress once the backend is connected. */
export default function GoalsPage() {
  const { sel } = useClassChoice();
  const [goals, setGoals, ready] = useStored<Record<string, number>>("boardprep.teacher.goals", {});
  if (!ready) return null;
  const goal = goals[sel] ?? 20;
  const classes = CLASSES.filter((c) => inSel(sel, c.id));

  return (
    <section className="card tch-block">
      <h2>Weekly goal</h2>
      <p className="muted tch-lead">Questions each student should practise this week in {scopeText(sel)}.</p>
      <label className="tch-label" htmlFor="goal">Questions per student: <b>{goal}</b></label>
      <input id="goal" className="tch-range" type="range" min={5} max={100} step={5} value={goal} onChange={(e) => setGoals({ ...goals, [sel]: Number(e.target.value) })} />
      <h3 className="tch-sub">Practised this week (sample)</h3>
      <ul className="tch-list">
        {classes.map((c) => {
          const pct = Math.round((c.active / c.students) * 100);
          return (
            <li key={c.id} className="tch-item tch-col">
              <span>
                <b>Class {c.name}</b> <small>{c.active} of {c.students} students ({pct}%)</small>
              </span>
              <span className="tch-bar" role="img" aria-label={`${pct} percent practised`}>
                <span style={{ width: `${pct}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
      <p className="notice" role="status">The goal is saved on this device only for now.</p>
    </section>
  );
}
