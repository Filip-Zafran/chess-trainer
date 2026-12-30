import { listSavedGames } from "../storage/gameStore";
import { listTrainingAttempts } from "../storage/trainingStore";

export function ProgressPage() {
  const games = listSavedGames().filter((game) => game.moves.length > 0);
  const complete = games.filter((game) => game.result !== "*").length;
  const attempts = listTrainingAttempts();
  const successfulExercises = attempts.filter((attempt) => attempt.success).length;
  const averagePlies = games.length ? Math.round(games.reduce((sum, game) => sum + game.moves.length, 0) / games.length) : 0;
  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toLocaleDateString("en-CA");
    return { label: date.toLocaleDateString(undefined, { weekday: "short" }), count: games.filter((game) => new Date(game.updatedAt).toLocaleDateString("en-CA") === key).length };
  });
  const maxActivity = Math.max(1, ...lastSevenDays.map((day) => day.count));

  return <section className="progress-page">
    <div className="eyebrow"><span className="eyebrow-line" /> YOUR DEVELOPMENT</div>
    <h1>My progress<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">A record of the practice you have actually completed.</p>
    <div className="stats-row progress-stats"><ProgressStat label="SAVED GAMES" value={String(games.length)} /><ProgressStat label="COMPLETED GAMES" value={String(complete)} /><ProgressStat label="EXERCISE SUCCESS" value={attempts.length ? `${Math.round(successfulExercises / attempts.length * 100)}%` : "—"} /><ProgressStat label="AVERAGE GAME LENGTH" value={games.length ? `${averagePlies} ply` : "—"} /></div>
    <section className="panel activity-panel"><div className="panel-heading"><div><div className="eyebrow small-eyebrow">LAST 7 DAYS</div><h3>Game activity</h3></div><span className="move-count">SAVED GAMES / DAY</span></div>
      {games.length ? <div className="activity-bars" role="img" aria-label={lastSevenDays.map((day) => `${day.label}: ${day.count} games`).join(", ")}>{lastSevenDays.map((day) => <div className="activity-day" key={day.label}><span>{day.count || ""}</span><div className="activity-bar-track"><i style={{ height: `${day.count ? Math.max(8, day.count / maxActivity * 100) : 0}%` }} /></div><small>{day.label}</small></div>)}</div> : <div className="progress-empty"><span>⌁</span><p>Your activity will appear here after you play and save a game.</p></div>}
    </section>
    <section className="panel unavailable-metrics"><div className="panel-heading"><div><div className="eyebrow small-eyebrow">ENGINE VERIFIED</div><h3>Playing performance</h3></div></div><p>Accuracy, average centipawn loss, tactical success, and skill radar will appear after move analysis and trainer exercises are available. No estimated performance is shown without that data.</p></section>
  </section>;
}

function ProgressStat({ label, value }: { label: string; value: string }) {
  return <div className="stat-card"><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-accent-line" /></div>;
}
