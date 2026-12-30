import { useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { tacticalExercises, tacticalPosition } from "../data/tactics";
import { recordTrainingAttempt } from "../storage/trainingStore";

export function TacticalTrainerPage() {
  const exercise = tacticalExercises[0];
  const [solved, setSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [message, setMessage] = useState("White to move. Find the forcing continuation.");
  const [selected, setSelected] = useState<string | null>(null);
  const position = useMemo(() => tacticalPosition(exercise), [exercise]);
  const display = useMemo(() => {
    const board = new Chess(position.fen());
    if (solved || showSolution) board.move(exercise.solutionSan);
    return board;
  }, [position, solved, showSolution, exercise.solutionSan]);
  const targets = selected ? position.moves({ square: selected as Square, verbose: true }).map((move) => move.to) : [];

  function attempt(from: string, to: string) {
    try {
      const next = new Chess(position.fen());
      const played = next.move({ from, to });
      if (!played) return false;
      if (played.san !== exercise.solutionSan) {
        setMessage("That move is legal, but it does not force the finish. Look for a move with check.");
        return false;
      }
      setSolved(true);
      recordTrainingAttempt("tactical", exercise.id, true);
      setSelected(null);
      setMessage("Correct. " + exercise.explanation);
      return true;
    } catch {
      return false;
    }
  }

  function clickSquare(square: string) {
    if (selected && targets.includes(square as Square) && attempt(selected, square)) return;
    const piece = position.get(square as Square);
    setSelected(piece?.color === position.turn() ? square : null);
  }

  function reset() {
    setSolved(false);
    setShowHint(false);
    setShowSolution(false);
    setSelected(null);
    setMessage("White to move. Find the forcing continuation.");
  }

  const squareStyles: Record<string, { background: string }> = {};
  targets.forEach((square) => { squareStyles[square] = { background: position.get(square as Square) ? "rgba(181, 214, 132, .4)" : "radial-gradient(rgba(181, 214, 132, .72) 18%, transparent 22%)" }; });

  return <section className="tactical-page">
    <div className="eyebrow"><span className="eyebrow-line" /> CALCULATE WITH PURPOSE</div>
    <h1>Tactical trainer<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">A starter exercise with a legal, checked solution. More curated positions can be added to this library.</p>
    <div className="tactical-layout">
      <div className="tactical-board"><Chessboard options={{ id: "tactical-trainer-board", position: display.fen(), boardOrientation: "white", allowDragging: !solved && !showSolution, showNotation: true, squareStyles, canDragPiece: ({ piece }) => !solved && !showSolution && piece.pieceType[0] === position.turn(), onPieceDrop: ({ sourceSquare, targetSquare }) => targetSquare ? attempt(sourceSquare, targetSquare) : false, onSquareClick: ({ square }) => clickSquare(square) }} /></div>
      <div className="game-sidebar">
        <section className="game-panel"><div className="eyebrow small-eyebrow">TACTICAL EXERCISE</div><h2 className="tactical-title">{exercise.title}</h2><span className="tactical-theme">{exercise.theme}</span><p className="opening-message">{message}</p>
          {!solved && !showSolution && <div className="tactical-actions"><button onClick={() => { setShowHint(true); setMessage("Hint: the black king is boxed in. Check whether the queen can capture with check."); }}>Give me a hint</button>{showHint && <button onClick={() => { setShowSolution(true); setMessage("Solution shown. Reset to try again."); }}>Show solution</button>}</div>}
          {(solved || showSolution) && <p className="opening-plan">{exercise.explanation}</p>}
          <div className="opening-actions"><button onClick={reset}>Try again</button></div>
        </section>
        <section className="game-panel"><div className="eyebrow small-eyebrow">CALCULATION CHECK</div><p className="opening-plan">Consider forcing moves first: checks, captures, and direct threats. The board accepts only legal moves and compares the move with the checked solution.</p></section>
      </div>
    </div>
  </section>;
}
