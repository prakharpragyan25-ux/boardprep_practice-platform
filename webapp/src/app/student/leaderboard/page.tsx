"use client";

import Leaderboard from "@/components/Leaderboard";

/* Where you stand in your section and in the whole class. */
export default function LeaderboardPage() {
  return (
    <div className="stack sd">
      <header className="sd-head">
        <h1 className="sd-title">Leaderboard</h1>
        <p className="muted sd-sub">See how you compare with your section and the whole class. Keep your streak going to climb.</p>
      </header>
      <Leaderboard />
    </div>
  );
}
