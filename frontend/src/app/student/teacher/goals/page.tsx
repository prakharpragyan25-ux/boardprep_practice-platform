"use client";

import Icon from "@/components/Icon";
import CardDoodle from "@/components/CardDoodle";
import { CLASSES, inSel, scopeText, useClassChoice, useStored } from "@/components/teacher/teacher";

/* A weekly practice goal for the class: questions per student. Students will see it as progress once the backend is connected. */
export default function GoalsPage() {
  const { sel } = useClassChoice();
  const [goals, setGoals, ready] = useStored<Record<string, number>>("boardprep.teacher.goals", {});
  if (!ready) return null;
  const goal = goals[sel] ?? 20;
  const classes = CLASSES.filter((c) => inSel(sel, c.id));

  return (
    <section className="card tinted a-emerald has-doodle tch-block">
      <CardDoodle name="target" />
      <div className="tch-block-head">
        <span className="offer-ico">
          <Icon name="target" size={22} />
        </span>
        <div>
          <h2>Weekly goal</h2>
          <p className="muted tch-lead">
            Questions each student should practise this week in {scopeText(sel)}.
          </p>
        </div>
      </div>
      <label className="tch-label" htmlFor="goal">
        Target questions per student: <b>{goal} questions</b>
      </label>
      <input
        id="goal"
        className="tch-range"
        type="range"
        min={5}
        max={100}
        step={5}
        value={goal}
        onChange={(e) => setGoals({ ...goals, [sel]: Number(e.target.value) })}
      />
      <h3 className="tch-sub">Practised this week (sample)</h3>
      <ul className="tch-list">
        {classes.map((c) => {
          const pct = Math.round((c.active / c.students) * 100);
          return (
            <li key={c.id} className="tch-item tch-col">
              <div className="tch-item-top">
                <span>
                  <b>Class {c.name}</b>{" "}
                  <small>
                    {c.active} of {c.students} students active
                  </small>
                </span>
                <strong className="sd-topic-val">{pct}%</strong>
              </div>
              <div className="bar" role="img" aria-label={`${pct} percent practised`}>
                <div style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="notice" role="status">
        The goal is saved on this device only for now.
      </p>
    </section>
  );
}
