import { useEffect, useState } from "react";
import { PlayPage } from "./components/PlayPage";
import { SettingsPage } from "./components/SettingsPage";
import { readPreferences } from "./storage/preferences";
import { listSavedGames } from "./storage/gameStore";
import { ProgressPage } from "./components/ProgressPage";
import { OpeningTrainerPage } from "./components/OpeningTrainerPage";
import { TacticalTrainerPage } from "./components/TacticalTrainerPage";
import { StrategicTrainerPage } from "./components/StrategicTrainerPage";
import { EndgameTrainerPage } from "./components/EndgameTrainerPage";
import { GameAnalysisPage } from "./components/GameAnalysisPage";
import { WeaknessesPage } from "./components/WeaknessesPage";
import { TrainingPlanPage } from "./components/TrainingPlanPage";
import { listTrainingAttempts } from "./storage/trainingStore";

type SectionId =
  | "dashboard"
  | "training-plan"
  | "play"
  | "opening"
  | "tactics"
  | "strategy"
  | "endgame"
  | "analysis"
  | "weaknesses"
  | "progress"
  | "settings";

type Section = {
  id: SectionId;
  label: string;
  shortLabel: string;
  group: "train" | "review" | "account";
  icon: string;
  description: string;
  status: "shell" | "next";
};

const sections: Section[] = [
  { id: "dashboard", label: "Dashboard", shortLabel: "Home", group: "train", icon: "⌂", description: "Your training at a glance.", status: "shell" },
  { id: "training-plan", label: "Daily Plan", shortLabel: "Plan", group: "train", icon: "◷", description: "A focused training routine based on your practice.", status: "shell" },
  { id: "play", label: "Play & Learn", shortLabel: "Play", group: "train", icon: "♞", description: "Play a training game and review each decision.", status: "shell" },
  { id: "opening", label: "Opening Trainer", shortLabel: "Openings", group: "train", icon: "▦", description: "Build a repertoire and practise your opening lines.", status: "shell" },
  { id: "tactics", label: "Tactical Trainer", shortLabel: "Tactics", group: "train", icon: "ϟ", description: "Calculate combinations and sharpen your pattern recognition.", status: "shell" },
  { id: "strategy", label: "Strategic Trainer", shortLabel: "Strategy", group: "train", icon: "◈", description: "Practise plans, structures and piece improvement.", status: "shell" },
  { id: "endgame", label: "Endgame Trainer", shortLabel: "Endgames", group: "train", icon: "♔", description: "Study essential endgames through repeatable positions.", status: "shell" },
  { id: "analysis", label: "Game Analysis", shortLabel: "Analysis", group: "review", icon: "⌕", description: "Import a game and find its critical moments.", status: "shell" },
  { id: "weaknesses", label: "My Weaknesses", shortLabel: "Weaknesses", group: "review", icon: "↗", description: "Find recurring patterns across your games.", status: "shell" },
  { id: "progress", label: "My Progress", shortLabel: "Progress", group: "review", icon: "▥", description: "Follow your practice and performance over time.", status: "next" },
  { id: "settings", label: "Settings", shortLabel: "Settings", group: "account", icon: "⚙", description: "Choose your coaching and training preferences.", status: "next" },
];

const sectionTitles: Record<Section["group"], string> = {
  train: "TRAIN",
  review: "REVIEW",
  account: "PREFERENCES",
};

function readTheme(): "dark" | "light" {
  const saved = window.localStorage.getItem("chess-trainer-theme");
  return saved === "light" ? "light" : "dark";
}

function App() {
  const [active, setActive] = useState<SectionId>("dashboard");
  const [theme, setTheme] = useState<"dark" | "light">(readTheme);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const current = sections.find((section) => section.id === active) ?? sections[0];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("chess-trainer-theme", theme);
  }, [theme]);

  function navigate(id: SectionId) {
    setActive(id);
    setMobileNavOpen(false);
  }

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`} aria-label="Main navigation">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">♞</div>
          <div className="brand-copy"><strong>Endgame</strong><span>PERSONAL CHESS COACH</span></div>
          <button className="close-nav icon-button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}>×</button>
        </div>

        <div className="sidebar-profile">
          <div className="profile-avatar">F</div>
          <div className="profile-copy"><strong>Your training space</strong><span>Player · approx. {readPreferences().approximateElo}</span></div>
          <span className="online-dot" title="Stored on this device" />
        </div>

        <nav className="nav-groups">
          {(["train", "review", "account"] as const).map((group) => (
            <div className="nav-group" key={group}>
              <p className="nav-heading">{sectionTitles[group]}</p>
              {sections.filter((section) => section.group === group).map((section) => (
                <button
                  key={section.id}
                  className={`nav-item ${active === section.id ? "active" : ""}`}
                  onClick={() => navigate(section.id)}
                  aria-current={active === section.id ? "page" : undefined}
                >
                  <span className="nav-icon" aria-hidden="true">{section.icon}</span>
                  <span>{section.label}</span>
                  {section.status === "next" && <span className="nav-soon" aria-label="Planned">·</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="local-note"><span className="local-note-icon">⌁</span><div><strong>Private by design</strong><span>Your training data stays here</span></div></div>
          <div className="sidebar-foot">A little better, every game.</div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-button icon-button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>☰</button>
            <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{current.label}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="local-badge"><span /> LOCAL SESSION</div>
            <button className="theme-toggle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span><span className="theme-label">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <button className="top-avatar" onClick={() => navigate("settings")} aria-label="Open settings">F</button>
          </div>
        </header>

        <div className="page-content">
          {active === "dashboard" ? <Dashboard onNavigate={navigate} /> : active === "training-plan" ? <TrainingPlanPage onNavigate={navigate} /> : active === "play" ? <PlayPage onBack={() => navigate("dashboard")} /> : active === "settings" ? <SettingsPage /> : active === "progress" ? <ProgressPage /> : active === "opening" ? <OpeningTrainerPage /> : active === "tactics" ? <TacticalTrainerPage /> : active === "strategy" ? <StrategicTrainerPage /> : active === "endgame" ? <EndgameTrainerPage /> : active === "analysis" ? <GameAnalysisPage /> : active === "weaknesses" ? <WeaknessesPage onNavigate={navigate} /> : <SectionPlaceholder section={current} onBack={() => navigate("dashboard")} />}
        </div>
      </main>
    </div>
  );
}

function Dashboard({ onNavigate }: { onNavigate: (id: SectionId) => void }) {
  const savedGames = listSavedGames();
  const playedGames = savedGames.filter((game) => game.moves.length > 0);
  const activeDays = new Set([...playedGames.map((game) => new Date(game.updatedAt).toLocaleDateString("en-CA")), ...listTrainingAttempts().map((attempt) => new Date(attempt.completedAt).toLocaleDateString("en-CA"))]);
  const streak = calculateStreak(activeDays);
  const preferences = readPreferences();
  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR TRAINING SPACE</div>
          <h1>Good to see you<span className="accent-dot">.</span></h1>
          <p className="welcome-subtitle">A clear head, a good position, and one decision at a time.</p>
        </div>
        <div className="date-chip"><span className="date-icon">◷</span><span>READY WHEN YOU ARE</span></div>
      </section>

      <section className="hero-card">
        <div className="hero-content">
          <div className="hero-kicker"><span className="hero-kicker-dot" /> YOUR NEXT SESSION</div>
          <h2>Make your next move<br />with <em>intention.</em></h2>
          <p>Start with a training game. Take your time, and your coach will help you understand the positions that matter.</p>
          <button className="primary-button" onClick={() => onNavigate("play")}><span>Start a training game</span><span className="button-arrow">↗</span></button>
          <div className="hero-caption"><span className="caption-divider" /> ENGINE-ASSISTED · COACH-EXPLAINED</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="board-glow" />
          <div className="mini-board">
            {"♜♞♝♛♚♝♞♜♟♟♟♟♟♟♟♟··································································".slice(0, 64).split("").map((piece, index) => (
              <div className={`mini-square ${(Math.floor(index / 8) + index % 8) % 2 === 0 ? "sq-light" : "sq-dark"}`} key={index}>{piece !== "·" && <span className={index < 16 ? "black-piece" : "white-piece"}>{piece}</span>}</div>
            ))}
          </div>
          <div className="art-label art-label-top"><span>01</span> POSITION</div>
          <div className="art-label art-label-bottom">THINK DEEPLY <span>↗</span></div>
        </div>
        <div className="hero-grain" />
      </section>

      <section className="stats-row" aria-label="Training statistics">
        <StatCard label="GAMES PLAYED" value={String(playedGames.length)} note={playedGames.length ? `${savedGames.filter((game) => game.result !== "*").length} completed` : "Your first game is waiting"} icon="♟" />
        <StatCard label="TRAINING STREAK" value={streak ? `${streak} day${streak === 1 ? "" : "s"}` : "—"} note={streak ? "Consecutive active days" : "Build a rhythm that lasts"} icon="↗" />
        <StatCard label="MOST PRACTISED" value={playedGames.length ? "Chess games" : "—"} note={playedGames.length ? "From your saved sessions" : "Patterns will appear here"} icon="⌁" />
        <StatCard label="EST. PLAYING LEVEL" value={String(preferences.approximateElo)} note="Your configured estimate" icon="◎" accent />
      </section>

      <section className="lower-grid">
        <div className="panel quick-panel">
          <div className="panel-heading"><div><div className="eyebrow small-eyebrow">PICK UP A SKILL</div><h3>Train with purpose</h3></div><span className="panel-counter">01 — 05</span></div>
          <div className="training-list">
            <TrainingLink number="01" title="Daily training plan" detail="A balanced, adjustable session" icon="◷" onClick={() => onNavigate("training-plan")} />
            <TrainingLink number="02" title="Play & Learn" detail="A game with thoughtful feedback" icon="♞" onClick={() => onNavigate("play")} />
            <TrainingLink number="03" title="Opening Trainer" detail="Make your first moves familiar" icon="▦" onClick={() => onNavigate("opening")} />
            <TrainingLink number="04" title="Tactical Trainer" detail="Spot the opportunity in the position" icon="ϟ" onClick={() => onNavigate("tactics")} />
            <TrainingLink number="05" title="Strategic Trainer" detail="Improve your plan and your pieces" icon="◈" onClick={() => onNavigate("strategy")} />
            <TrainingLink number="06" title="Endgame Trainer" detail="Turn technique into confidence" icon="♔" onClick={() => onNavigate("endgame")} />
          </div>
        </div>

        <div className="right-stack">
          <div className="panel progress-panel">
            <div className="panel-heading"><div><div className="eyebrow small-eyebrow">YOUR DEVELOPMENT</div><h3>Progress, over time</h3></div><button className="text-button" onClick={() => onNavigate("progress")}>View all <span>↗</span></button></div>
            <div className="empty-chart">
              <div className="chart-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span></div>
              <div className="chart-plot"><div className="chart-gridline line-one" /><div className="chart-gridline line-two" /><div className="chart-gridline line-three" /><div className="chart-gridline line-four" /><div className="chart-empty-state"><span className="chart-empty-icon">⌁</span><span>Your progress will take shape<br />as you train.</span></div><div className="chart-x-labels"><span>START</span><span>YOUR JOURNEY</span></div></div>
            </div>
          </div>
          <div className="coach-note">
            <div className="coach-note-icon">✳</div>
            <div><div className="coach-note-label">A NOTE FROM YOUR COACH</div><p>“Good chess begins with a better question: <em>what changed in the position?</em>”</p></div>
            <span className="coach-note-mark">“</span>
          </div>
        </div>
      </section>
      <footer className="page-footer"><span>ENDGAME <i>·</i> PERSONAL CHESS COACH</span><span>BUILT FOR THE LONG GAME</span></footer>
    </div>
  );
}

function calculateStreak(activeDays: Set<string>) {
  if (!activeDays.size) return 0;
  const today = new Date();
  const todayKey = today.toLocaleDateString("en-CA");
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toLocaleDateString("en-CA");
  if (!activeDays.has(todayKey) && !activeDays.has(yesterdayKey)) return 0;
  const cursor = activeDays.has(todayKey) ? today : yesterday;
  let count = 0;
  while (activeDays.has(cursor.toLocaleDateString("en-CA"))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

function StatCard({ label, value, note, icon, accent = false }: { label: string; value: string; note: string; icon: string; accent?: boolean }) {
  return <div className="stat-card"><div className={`stat-icon ${accent ? "stat-icon-accent" : ""}`}>{icon}</div><div className="stat-label">{label}</div><div className={`stat-value ${accent ? "stat-value-accent" : ""}`}>{value}</div><div className="stat-note">{note}</div><div className="stat-accent-line" /></div>;
}

function TrainingLink({ number, title, detail, icon, onClick }: { number: string; title: string; detail: string; icon: string; onClick: () => void }) {
  return <button className="training-link" onClick={onClick}><span className="training-number">{number}</span><span className="training-link-icon">{icon}</span><span className="training-link-copy"><strong>{title}</strong><span>{detail}</span></span><span className="training-link-arrow">↗</span></button>;
}

function SectionPlaceholder({ section, onBack }: { section: Section; onBack: () => void }) {
  return (
    <section className="placeholder-page">
      <div className="eyebrow"><span className="eyebrow-line" /> TRAINING WORKSPACE</div>
      <div className="placeholder-icon">{section.icon}</div>
      <h1>{section.label}<span className="accent-dot">.</span></h1>
      <p className="placeholder-description">{section.description}</p>
      <div className="build-status"><span className="status-indicator" /><div><strong>Workspace foundation is ready</strong><span>This section will come online as its training features are built.</span></div><span className="status-tag">PLANNED</span></div>
      <button className="secondary-button" onClick={onBack}><span>←</span> Back to dashboard</button>
    </section>
  );
}

export default App;
