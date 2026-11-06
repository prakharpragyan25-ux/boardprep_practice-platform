"use client";

import { ACTIVITIES, CLASSES, WEAK, className, inSel, scopeText, useClassChoice } from "@/components/teacher/teacher";

/* Who did and who did not do each activity, and the weak chapters with a suggested action. */
export default function ReportsPage() {
  const { sel } = useClassChoice();
  const classes = CLASSES.filter((c) => inSel(sel, c.id));
  const students = classes.reduce((n, c) => n + c.students, 0);
  const rows = ACTIVITIES.map((a) => {
    const did = classes.reduce((n, c) => n + Math.round((c.students * (a.did[c.id] ?? 0)) / 100), 0);
    const score = a.score ? Math.round(classes.reduce((n, c) => n + (a.score?.[c.id] ?? 0) * c.students, 0) / Math.max(students, 1)) : null;
    return { name: a.name, did, notDid: students - did, score };
  });
  const weak = WEAK.filter((w) => inSel(sel, w.classId)).sort((a, b) => b.students - a.students);

  return (
    <>
      <section className="card tch-block">
        <h2>Who did what</h2>
        <p className="muted tch-lead">
          {scopeText(sel)}, {students} students.
        </p>
        <div className="tch-table-wrap">
          <table className="tch-table">
            <thead>
              <tr><th>Activity</th><th>Did</th><th>Did not</th><th>Average score</th></tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.name}>
                  <td>{a.name}</td>
                  <td>{a.did} <small>({Math.round((a.did / Math.max(students, 1)) * 100)}%)</small></td>
                  <td>{a.notDid}</td>
                  <td>{a.score === null ? "No score" : `${a.score}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card tch-block">
        <h2>Weak chapters</h2>
        <ul className="tch-list">
          {weak.map((w) => (
            <li key={w.classId + w.chapter} className="tch-item">
              <span>
                <b>{w.chapter}</b> <span className="tch-class">{className(w.classId)}</span>
                <small>{w.students} students under 60%</small>
              </span>
              <button type="button" className="btn btn-ghost">Assign revision</button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
