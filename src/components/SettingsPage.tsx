import { useState } from "react";
import { DEFAULT_PREFERENCES, readPreferences, writePreferences, type TrainerPreferences } from "../storage/preferences";

const modeLabels: Record<TrainerPreferences["coachingMode"], string> = {
  direct: "Direct coaching",
  socratic: "Socratic",
  silent: "Silent",
  "critical-moments": "Critical moments only",
  hint: "Progressive hints",
  retry: "Retry mistakes",
};

export function SettingsPage() {
  const [preferences, setPreferences] = useState(readPreferences);
  const [saved, setSaved] = useState(false);

  function update<K extends keyof TrainerPreferences>(key: K, value: TrainerPreferences[K]) {
    setPreferences((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function save() {
    try {
      writePreferences(preferences);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  function reset() {
    setPreferences(DEFAULT_PREFERENCES);
    setSaved(false);
  }

  return <section className="settings-page">
    <div className="eyebrow"><span className="eyebrow-line" /> YOUR TRAINING SPACE</div>
    <h1>Settings<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">Tune coaching and training to the way you study chess.</p>
    <div className="settings-grid">
      <section className="game-panel settings-panel">
        <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">PLAYER</div><h2>Your level</h2></div></div>
        <label className="settings-field"><span>Approximate Elo</span><strong>{preferences.approximateElo}</strong><input type="range" min="800" max="2800" step="50" value={preferences.approximateElo} onChange={(event) => update("approximateElo", Number(event.target.value))} /><small>This guides explanation depth and training recommendations.</small></label>
      </section>
      <section className="game-panel settings-panel">
        <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">COACHING</div><h2>Feedback preferences</h2></div></div>
        <label className="settings-field"><span>Coaching style</span><select value={preferences.coachingMode} onChange={(event) => update("coachingMode", event.target.value as TrainerPreferences["coachingMode"])}>{Object.entries(modeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label className="settings-field"><span>Explanation detail</span><select value={preferences.explanationDetail} onChange={(event) => update("explanationDetail", event.target.value as TrainerPreferences["explanationDetail"])}><option value="brief">Brief</option><option value="standard">Standard</option><option value="detailed">Detailed</option></select></label>
        <label className="settings-field"><span>Coaching language</span><select value={preferences.language} onChange={(event) => update("language", event.target.value)}>{["English", "Deutsch", "Español", "Français"].map((language) => <option key={language}>{language}</option>)}</select></label>
      </section>
      <section className="game-panel settings-panel">
        <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">TRAINING</div><h2>Session setup</h2></div></div>
        <label className="settings-field"><span>Daily training time <strong>{preferences.trainingMinutes} min</strong></span><input type="range" min="10" max="120" step="5" value={preferences.trainingMinutes} onChange={(event) => update("trainingMinutes", Number(event.target.value))} /></label>
        <label className="settings-field"><span>Stockfish analysis depth <strong>{preferences.analysisDepth}</strong></span><input type="range" min="8" max="24" value={preferences.analysisDepth} onChange={(event) => update("analysisDepth", Number(event.target.value))} /><small>Higher depth takes longer and can use more CPU.</small></label>
        <label className="settings-field"><span>Alternative moves</span><select value={preferences.alternativeCount} onChange={(event) => update("alternativeCount", Number(event.target.value))}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></select></label>
        <label className="settings-toggle"><input type="checkbox" checked={preferences.automaticContinuation} onChange={(event) => update("automaticContinuation", event.target.checked)} /><span><strong>Automatic game continuation</strong><small>Allow Stockfish to reply immediately after your move.</small></span></label>
      </section>
    </div>
    <div className="settings-actions"><button className="secondary-button" onClick={reset}>Reset defaults</button><button className="fen-submit" onClick={save}>Save preferences</button>{saved && <span role="status">Saved on this device.</span>}</div>
  </section>;
}
