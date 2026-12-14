"use client";

import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { apiCall } from "@/lib/apiAuth";
import type { LeaderEntry, LeaderboardData } from "@/functions/leaderboard";
import "@/styles/leaderboard.css";

/* Section and whole-class rankings. Fire = points (hot when the streak is 3 days or more), bolt = days in a row. */

function useLeaderboard(classLevel?: 10 | 12, section?: string) {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const qs = new URLSearchParams();
  if (classLevel) qs.set("classLevel", String(classLevel));
  if (section) qs.set("section", section);
  const path = `/api/leaderboard${qs.size ? `?${qs}` : ""}`;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiCall<LeaderboardData>(path, undefined, { forceNetwork: tick > 0 })
      .then((d) => {
        if (cancelled) return;
        if (d) {
          setData(d);
          setError(null);
        } else setError("Could not reach the server.");
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Could not load the rankings."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  return { data, error, loading, reload: () => setTick((n) => n + 1) };
}

function Row({ e }: { e: LeaderEntry }) {
  const hot = e.streak >= 3;
  return (
    <li className={`lb-row${e.isMe ? " me" : ""}${e.rank <= 3 ? ` top top-${e.rank}` : ""}`}>
      <span className="lb-rank">{e.rank <= 3 ? <Icon name="trophy" size={16} /> : null}{e.rank}</span>
      <span className="lb-name">
        {e.name}
        {e.isMe && <em>You</em>}
        <small>
          {e.attempts} {e.attempts === 1 ? "test" : "tests"} · {e.avg}% average
        </small>
      </span>
      <span className={`lb-streak${e.streak > 0 ? " on" : ""}`} title={`${e.streak} ${e.streak === 1 ? "day" : "days"} in a row`}>
        <Icon name="bolt" size={14} />
        {e.streak}
      </span>
      <span className={`lb-points${hot ? " hot" : ""}`} title="Points: average score plus streak bonus">
        <Icon name="flame" size={16} />
        {e.points}
      </span>
    </li>
  );
}

function Board({ title, sub, rows, empty }: { title: string; sub: string; rows: LeaderEntry[]; empty: string }) {
  return (
    <section className="lb-card" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <p>{sub}</p>
      </header>
      {rows.length === 0 ? <p className="lb-empty">{empty}</p> : <ol>{rows.map((e) => <Row key={e.id} e={e} />)}</ol>}
    </section>
  );
}

export default function Leaderboard({ staff = false }: { staff?: boolean }) {
  const [level, setLevel] = useState<10 | 12>(10);
  const [section, setSection] = useState("");
  const { data, error, loading, reload } = useLeaderboard(staff ? level : undefined, staff ? section : undefined);

  const first = useCallback(() => data?.sections[0] ?? "", [data]);
  useEffect(() => {
    if (staff && data && !section) setSection(first());
  }, [staff, data, section, first]);

  if (error) {
    return (
      <p className="notice" role="alert">
        {error} <button type="button" className="tch-mini-link" onClick={reload}>Try again</button>
      </p>
    );
  }
  if (!data) return <p className="muted">{loading ? "Loading rankings…" : ""}</p>;

  const { me } = data;
  return (
    <div className="lb">
      {staff && (
        <div className="lb-pick">
          <label>
            Class
            <select className="tch-input" value={level} onChange={(e) => { setLevel(Number(e.target.value) as 10 | 12); setSection(""); }}>
              <option value={10}>Class 10</option>
              <option value={12}>Class 12</option>
            </select>
          </label>
          <label>
            Section
            <select className="tch-input" value={data.section} onChange={(e) => setSection(e.target.value)}>
              {data.sections.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
      )}

      {!staff && (
        <div className="lb-me">
          <div className="lb-me-card">
            <span className="lb-me-ico"><Icon name="trophy" size={20} /></span>
            <b>{data.sectionRank ? `#${data.sectionRank}` : "–"}</b>
            <span>in section {data.classLevel}-{data.section}</span>
            <small>{data.sectionRank ? `of ${data.sectionSize} students` : "Take a mock test to get ranked"}</small>
          </div>
          <div className="lb-me-card">
            <span className="lb-me-ico"><Icon name="results" size={20} /></span>
            <b>{data.classRank ? `#${data.classRank}` : "–"}</b>
            <span>in Class {data.classLevel}</span>
            <small>{data.classRank ? `of ${data.classSize} students` : "All sections together"}</small>
          </div>
          <div className="lb-me-card hot">
            <span className="lb-me-ico"><Icon name="bolt" size={20} /></span>
            <b>{me?.streak ?? 0}</b>
            <span>day streak</span>
            <small>{me ? `+${Math.min(me.streak * data.formula.perDay, data.formula.cap)} bonus points` : "Come back every day"}</small>
          </div>
          <div className="lb-me-card hot">
            <span className="lb-me-ico"><Icon name="flame" size={20} /></span>
            <b>{me?.points ?? 0}</b>
            <span>points</span>
            <small>{me ? `${me.avg}% average + streak` : "Score + streak bonus"}</small>
          </div>
        </div>
      )}

      <div className="lb-boards">
        <Board
          title={`Section ${data.classLevel}-${data.section}`}
          sub={`${data.sectionSize} ranked`}
          rows={data.sectionBoard}
          empty="Nobody in this section has taken a test in the last 30 days."
        />
        <Board
          title={`All of Class ${data.classLevel}`}
          sub={`${data.classSize} ranked, every section`}
          rows={data.classBoard}
          empty="Nobody in this class has taken a test in the last 30 days."
        />
      </div>

      <p className="lb-note">
        Points = average mock score (last {data.formula.windowDays} days) + {data.formula.perDay} for every day in a row, up to {data.formula.cap}.
        Take a test or answer the Question of the Day each day to keep your streak and climb the board.
      </p>
    </div>
  );
}
