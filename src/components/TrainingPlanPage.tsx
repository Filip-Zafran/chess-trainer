import { listWeaknesses } from "../storage/weaknessStore";
import { readPreferences } from "../storage/preferences";
import type { TrainingKind } from "../storage/trainingStore";

type TrainingSection = "opening" | "tactics" | "strategy" | "endgame" | "play";
const destinations: Record<TrainingSection, TrainingSection> = { opening: "opening", tactics: "tactics", strategy: "strategy", endgame: "endgame", play: "play" };

export function TrainingPlanPage({ onNavigate }: { onNavigate: (id: TrainingSection) => void }) {
  const prefs = readPreferences();
  const opening = Math.max(1, Math.round(prefs.trainingMinutes * 0.11));
  const tactics = Math.max(2, Math.round(prefs.trainingMinutes * 0.22));
  const targeted = Math.max(2, Math.round(prefs.trainingMinutes * 0.22));
  const game = Math.max(2, prefs.trainingMinutes - opening - tactics - targeted);
  const weaknesses = listWeaknesses();
  const groups = new Map<string, number>();
  weaknesses.forEach((item) => groups.set(item.category, (groups.get(item.category) ?? 0) + 1));
  const top = [...groups.entries()].sort((a, b) => b[1] - a[1])[0];
  const targetText = top ? "Review " + top[0].replaceAll("-", " ") + " from " + top[1] + " engine-flagged position(s)." : "Analyse a game to create a targeted review item.";
  const plan: { kind: TrainingKind | "game"; title: string; minutes: number; body: string; destination: TrainingSection }[] = [
    { kind: "opening", title: "Opening repetition", minutes: opening, body: "Reproduce a line, then recall its purpose.", destination: "opening" },
    { kind: "tactical", title: "Tactical calculation", minutes: tactics, body: "Solve a position and calculate forcing replies.", destination: "tactics" },
    { kind: "strategic", title: "Targeted weakness", minutes: targeted, body: targetText, destination: top ? (top[0] === "endgame-error" ? "endgame" : "tactics") : "strategy" },
    { kind: "game", title: "Training game or review", minutes: game, body: "Play a game at a manageable pace or inspect a critical position.", destination: "play" },
  ];
  return <section className="settings-page">
    <div className="eyebrow"><span className="eyebrow-line" /> A ROUTINE BUILT FOR YOU</div>
    <h1>Daily training plan<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">A {prefs.trainingMinutes}-minute outline from your settings and recorded engine flags.</p>
    <div className="training-plan-list">{plan.map((item, index) => <article className="game-panel training-plan-item" key={item.title}><span className="training-plan-number">0{index + 1}</span><div><div className="eyebrow small-eyebrow">{item.minutes} MINUTES</div><h2>{item.title}</h2><p>{item.body}</p></div><button className="secondary-button" onClick={() => onNavigate(destinations[item.destination])}>Start ↗</button></article>)}</div>
    {!weaknesses.length && <p className="coach-method">The targeted segment is a general strategic exercise until your games provide repeated engine-backed weaknesses.</p>}
  </section>;
}
