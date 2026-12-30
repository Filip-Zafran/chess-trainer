import { useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import { openingLessons } from "../data/openings";
import { recordTrainingAttempt } from "../storage/trainingStore";
import { recordTrainingAttempt } from "../storage/trainingStore";

export function OpeningTrainerPage() {
  const [lessonId, setLessonId] = useState(openingLessons[0].id);
  const [mode, setMode] = useState<"learn" | "memorise">("learn");
  const [ply, setPly] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("Choose a legal move on the board to begin.");
  const lesson = openingLessons.find((item) => item.id === lessonId) ?? openingLessons[0];
  const game = useMemo(() => {
    const board = new Chess();
    lesson.sanMoves.slice(0, ply).forEach((san) => board.move(san));
    return board;
  }, [lesson, ply]);
  const expected = lesson.sanMoves[ply];
  const targetSquares = selected ? game.moves({ square: selected as Square, verbose: true }).map((move) => move.to) : [];

  function chooseLesson(id: string) {
    setLessonId(id);
    setPly(0);
    setSelected(null);
    setMessage("Choose a legal move on the board to begin.");
  }

  function makeMove(from: string, to: string) {
    if (!expected) return false;
    try {
      const attempt = new Chess(game.fen());
      const played = attempt.move({ from, to });
      if (!played) return false;
      if (played.san !== expected) {
        setMessage(mode === "learn" ? "That move is legal. The repertoire move here is " + expected + "." : "Legal move, but it does not match this repertoire line. Try again.");
        return false;
      }
      setPly((value) => value + 1);
      if (ply + 1 === lesson.sanMoves.length) recordTrainingAttempt("opening", lesson.id, true);
      if (ply + 1 === lesson.sanMoves.length) recordTrainingAttempt("opening", lesson.id, true);
      setSelected(null);
      setMessage("Correct: " + played.san + ". " + (mode === "learn" ? lesson.purpose : "Keep the full line in mind."));
      return true;
    } catch {
      return false;
    }
  }

  function clickSquare(square: string) {
    if (selected && targetSquares.includes(square)) {
      if (makeMove(selected, square)) return;
    }
    const piece = game.get(square as Square);
    setSelected(piece?.color === game.turn() ? square : null);
  }

  function applyExpected() {
    if (!expected) return;
    try {
      const next = new Chess(game.fen());
      const move = next.move(expected);
      setPly((value) => value + 1);
      if (ply + 1 === lesson.sanMoves.length) recordTrainingAttempt("opening", lesson.id, true);
      if (ply + 1 === lesson.sanMoves.length) recordTrainingAttempt("opening", lesson.id, true);
      setSelected(null);
      setMessage(move.san + ": " + lesson.purpose);
    } catch {
      setMessage("This move could not be played from the current position.");
    }
  }

  const squareStyles: Record<string, { background: string }> = {};
  targetSquares.forEach((square) => {
    squareStyles[square] = { background: game.get(square as Square) ? "rgba(181, 214, 132, .4)" : "radial-gradient(rgba(181, 214, 132, .72) 18%, transparent 22%)" };
  });

  return <section className="opening-page">
    <div className="eyebrow"><span className="eyebrow-line" /> BUILD YOUR REPERTOIRE</div>
    <h1>Opening trainer<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">Practise a small starter set of legal repertoire lines and learn their plans.</p>
    <div className="opening-layout">
      <div className="opening-board"><Chessboard options={{ id: "opening-trainer-board", position: game.fen(), boardOrientation: "white", allowDragging: Boolean(expected), showNotation: true, squareStyles, canDragPiece: ({ piece }) => Boolean(expected) && piece[0] === game.turn(), onPieceDrop: ({ sourceSquare, targetSquare }) => makeMove(sourceSquare, targetSquare), onSquareClick: ({ square }) => clickSquare(square) }} /></div>
      <div className="game-sidebar">
        <section className="game-panel"><div className="eyebrow small-eyebrow">OPENING LINE</div><label className="settings-field"><span>Select lesson</span><select value={lessonId} onChange={(event) => chooseLesson(event.target.value)}>{openingLessons.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <div className="side-choice" role="group" aria-label="Practice mode"><button className={mode === "learn" ? "selected" : ""} onClick={() => setMode("learn")}>Learn</button><button className={mode === "memorise" ? "selected" : ""} onClick={() => setMode("memorise")}>Memorise</button></div>
          <div className="opening-progress"><span>{Math.min(ply, lesson.sanMoves.length)} / {lesson.sanMoves.length} half-moves</span><div><i style={{ width: (ply / lesson.sanMoves.length * 100) + "%" }} /></div></div>
          <p className="opening-message">{expected ? (game.turn() === "w" ? "White" : "Black") + " to play. " + message : "Line complete. " + lesson.plan}</p>
          {mode === "learn" && expected && <button className="engine-play-button" onClick={applyExpected}><span>Show and play {expected}</span><span>↗</span></button>}
          <div className="opening-actions"><button onClick={() => { setPly(0); setMessage("Line reset. Try again from move one."); }}>Restart line</button><button onClick={() => { const random = openingLessons[Math.floor(Math.random() * openingLessons.length)]; chooseLesson(random.id); }}>Random line</button></div>
        </section>
        <section className="game-panel"><div className="eyebrow small-eyebrow">WHY THIS SETUP</div><p className="opening-plan">{lesson.purpose}</p><p className="opening-plan"><strong>Plan:</strong> {lesson.plan}</p></section>
      </div>
    </div>
  </section>;
}
