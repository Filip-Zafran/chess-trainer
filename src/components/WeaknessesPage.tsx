import { useState } from "react";
import type { WeaknessRecord } from "../shared/chess";
import { listWeaknesses, saveWeakness } from "../storage/weaknessStore";

const labels: Record<string, string> = {
  "hanging-piece": "Hanging pieces", "missed-tactic": "Missed tactics", "calculation-error": "Calculation errors",
  fork: "Forks", pin: "Pins", skewer: "Skewers", "discovered-attack": "Discovered attacks",
  "king-safety": "King safety", "pawn-structure": "Pawn structure", "weak-square": "Weak squares",
  "piece-placement": "Piece placement", "unnecessary-pawn-move": "Unnecessary pawn moves",
  "premature-attack": "Premature attacks", "poor-exchange": "Poor exchanges", "lost-initiative": "Lost initiative",
  "opening-inaccuracy": "Opening inaccuracies", "poor-development": "Poor development", "center-control": "Centre control",
  "endgame-error": "Endgame errors", "failed-conversion": "Failed conversion", "poor-defense": "Defence",
};

export function WeaknessesPage({ onNavigate }: { onNavigate: (id: "analysis" | "tactics" | "endgame") => void }) {
  const [records, setRecords] = useState(listWeaknesses);
  const grouped = new Map<string, WeaknessRecord[]>();
  records.forEach((record) => grouped.set(record.category, [...(grouped.get(record.category) ?? []), record]));
  const recurring = [...grouped.entries()]
    .map(([category, items]) => ({ category, items, games: new Set(items.map((item) => item.gameId)).size }))
    .filter((entry) => entry.games >= 3)
    .sort((a, b) => b.games - a.games || b.items.length - a.items.length);

  function markSolved(record: WeaknessRecord, solved: boolean) {
    const updated = { ...record, solvedOnRetry: solved };
    saveWeakness(updated);
    setRecords(listWeaknesses().map((item) => item.id === record.id ? updated : item));
  }

  return <section className="settings-page">
    <div className="eyebrow"><span className="eyebrow-line" /> PATTERNS FROM YOUR GAMES</div>
    <h1>My weaknesses<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">Only recurring patterns across at least three games are presented as trends.</p>
    {recurring.length ? <div className="weakness-grid">{recurring.map((entry) => <section className="game-panel" key={entry.category}><div className="eyebrow small-eyebrow">REPEATED IN {entry.games} GAMES</div><h2 className="tactical-title">{labels[entry.category] ?? entry.category}</h2><p className="opening-plan">{entry.items.length} engine-flagged positions. Review a saved position and practise the underlying idea.</p><button className="secondary-button" onClick={() => onNavigate(entry.category === "endgame-error" ? "endgame" : "tactics")}>Practise this theme ↗</button></section>)}</div> : <section className="game-panel weakness-empty"><span>⌁</span><h2>No recurring pattern yet</h2><p>Play and analyse more games. A category appears here only after engine-backed records from three different games.</p></section>}
    {records.length > 0 && <section className="game-panel weakness-records"><div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">ENGINE FLAGGED POSITIONS</div><h2>Review log</h2></div><span className="move-count">{records.length} RECORDS</span></div>{records.slice(0, 20).map((record) => <article className="weakness-row" key={record.id}><div><strong>{labels[record.category] ?? record.category} · {record.evaluationLossCp ?? "—"} cp</strong><span>{record.explanation}</span></div><button onClick={() => markSolved(record, !record.solvedOnRetry)}>{record.solvedOnRetry ? "Solved on retry ✓" : "Mark solved on retry"}</button></article>)}</section>}
  </section>;
}
