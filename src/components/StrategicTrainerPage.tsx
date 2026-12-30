import { useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import { recordTrainingAttempt } from "../storage/trainingStore";

const position = new Chess();
["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"].forEach((move) => position.move(move));
const plans = [
  { title: "Secure the king", text: "Consider castling and completing development before opening the centre." },
  { title: "Prepare a central break", text: "Ask whether c3 and d4 can gain space without leaving the king in the centre." },
  { title: "Improve coordination", text: "Look for a useful developing move that connects the pieces and keeps options open." },
];

export function StrategicTrainerPage() {
  const [selected, setSelected] = useState<number | null>(null);
  const [reflection, setReflection] = useState("");
  const [recorded, setRecorded] = useState(false);
  return <section className="opening-page">
    <div className="eyebrow"><span className="eyebrow-line" /> THINK IN PLANS</div>
    <h1>Strategic trainer<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">Several plans can be reasonable. Compare what each plan asks of your pieces and pawns.</p>
    <div className="opening-layout">
      <div className="opening-board"><Chessboard options={{ id: "strategic-trainer-board", position: position.fen(), boardOrientation: "white", allowDragging: false, showNotation: true }} /></div>
      <div className="game-sidebar">
        <section className="game-panel"><div className="eyebrow small-eyebrow">POSITION QUESTION</div><h2 className="tactical-title">What should White improve first?</h2><p className="opening-message">Both sides have developed their knights and bishops. White is to move. Choose a plan and consider its tradeoffs.</p>
          <div className="strategy-options">{plans.map((plan, index) => <button className={selected === index ? "selected" : ""} key={plan.title} onClick={() => { setSelected(index); setRecorded(false); }}><strong>{plan.title}</strong><span>{selected === index ? plan.text : "Explore this plan"}</span></button>)}</div>
          <label className="settings-field strategy-reflection"><span>Your reason</span><textarea rows={3} value={reflection} onChange={(event) => { setReflection(event.target.value); setRecorded(false); }} placeholder="Which pieces or pawn breaks support your plan?" /></label>
          <button className="engine-play-button" disabled={selected === null || !reflection.trim() || recorded} onClick={() => { recordTrainingAttempt("strategic", "central-development", true); setRecorded(true); }}><span>{recorded ? "Reflection recorded" : "Record this reflection"}</span><span>{recorded ? "✓" : "↗"}</span></button>
        </section>
        <section className="game-panel"><div className="eyebrow small-eyebrow">PLAN CHECKLIST</div><p className="opening-plan">Before choosing, check king safety, the worst-placed piece, pawn breaks, and what your opponent is preparing. This exercise accepts more than one plan; it records practice, not an engine rating.</p></section>
      </div>
    </div>
  </section>;
}
