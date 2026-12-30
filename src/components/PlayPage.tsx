import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Chess, type Move, type Square } from "chess.js";
import { Chessboard } from "react-chessboard";
import type { ChessGame, EngineScore, PrincipalVariation, PromotionPiece, RecordedMove, UciMove, WeaknessCategory } from "../shared/chess";
import { useStockfish } from "../hooks/useStockfish";
import { deleteSavedGame, listSavedGames, saveGame } from "../storage/gameStore";
import { readPreferences } from "../storage/preferences";
import { saveWeakness, weaknessCategoryFromText } from "../storage/weaknessStore";

const START_FEN = new Chess().fen();
const PROMOTIONS = [
  { value: "q", label: "Queen", icon: "♛" },
  { value: "r", label: "Rook", icon: "♜" },
  { value: "b", label: "Bishop", icon: "♝" },
  { value: "n", label: "Knight", icon: "♞" },
] as const;

type PendingPromotion = { from: string; to: string };
type PlayerSideChoice = "white" | "black" | "random";
type PendingCoachPosition = { gameId: string; ply: number; fenBefore: string; fen: string; san: string; move: UciMove; color: "w" | "b"; before?: EngineScore; bestMoveSan?: string; alternatives: PrincipalVariation[] };
type LocalCoachFeedback = { san: string; classification: string; before: EngineScore; after: EngineScore; lossCp: number; alternatives: PrincipalVariation[]; summary: string; ai?: { summary: string; why: string; accomplishes: string[]; weaknesses: string[]; missedOpportunities: string[]; threats: string[]; longTermPlan: string } };

function toUciMove(move: Pick<Move, "from" | "to" | "promotion">): UciMove {
  const promotion: PromotionPiece | undefined = move.promotion === "q" || move.promotion === "r" || move.promotion === "b" || move.promotion === "n" ? move.promotion : undefined;
  return { from: move.from, to: move.to, ...(promotion ? { promotion } : {}) };
}

export function PlayPage({ onBack }: { onBack: () => void }) {
  const preferences = readPreferences();
  const [initialFen, setInitialFen] = useState(START_FEN);
  const [timeline, setTimeline] = useState<UciMove[]>([]);
  const [cursor, setCursor] = useState(0);
  const [orientation, setOrientation] = useState<"white" | "black">("white");
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [fenDraft, setFenDraft] = useState(START_FEN);
  const [fenError, setFenError] = useState("");
  const [showFenForm, setShowFenForm] = useState(false);
  const [showPgnForm, setShowPgnForm] = useState(false);
  const [pgnDraft, setPgnDraft] = useState("");
  const [pgnError, setPgnError] = useState("");
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [notice, setNotice] = useState("");
  const [selectedSide, setSelectedSide] = useState<PlayerSideChoice>("white");
  const [playerColor, setPlayerColor] = useState<"w" | "b">("w");
  const [opponentElo, setOpponentElo] = useState(preferences.approximateElo);
  const [engineMovePending, setEngineMovePending] = useState(false);
  const [moveTimes, setMoveTimes] = useState<string[]>([]);
  const [gameId, setGameId] = useState<string | null>(null);
  const [gameCreatedAt, setGameCreatedAt] = useState<string | null>(null);
  const [gameSource, setGameSource] = useState<ChessGame["source"]>("training");
  const [savedGames, setSavedGames] = useState<ChessGame[]>(() => listSavedGames());
  const [saveError, setSaveError] = useState("");
  const [pendingCoach, setPendingCoach] = useState<PendingCoachPosition | null>(null);
  const [coachFeedback, setCoachFeedback] = useState<LocalCoachFeedback | null>(null);
  const [showCoachModal, setShowCoachModal] = useState(false);
  const gameSessionRef = useRef(0);
  const coachRequestRef = useRef(0);

  const game = useMemo(() => {
    const replay = new Chess(initialFen);
    timeline.slice(0, cursor).forEach((move) => {
      replay.move({ from: move.from, to: move.to, promotion: move.promotion });
    });
    return replay;
  }, [initialFen, timeline, cursor]);

  const history = game.history({ verbose: true });
  const lastMove = history.at(-1);
  const isGameOver = game.isGameOver();
  const isPlayersTurn = game.turn() === playerColor;
  const engine = useStockfish(game.fen(), preferences.analysisDepth);
  const moveTargets = selectedSquare
    ? game.moves({ square: selectedSquare as Square, verbose: true }).map((move) => move.to)
    : [];

  const squareStyles: Record<string, CSSProperties> = {};
  if (lastMove) {
    squareStyles[lastMove.from] = { background: "rgba(185, 211, 121, .28)" };
    squareStyles[lastMove.to] = { background: "rgba(185, 211, 121, .4)" };
  }
  if (selectedSquare) squareStyles[selectedSquare] = { background: "rgba(181, 214, 132, .48)" };
  moveTargets.forEach((square) => {
    const occupied = game.get(square as Square) !== null;
    squareStyles[square] = {
      background: occupied
        ? "radial-gradient(transparent 56%, rgba(181, 214, 132, .75) 58%, rgba(181, 214, 132, .75) 70%, transparent 72%)"
        : "radial-gradient(rgba(181, 214, 132, .72) 18%, transparent 22%)",
    };
  });

  function isPromotion(from: string, to: string) {
    const piece = game.get(from as Square);
    return piece?.type === "p" && (to.endsWith("8") || to.endsWith("1"));
  }

  function commitMove(from: string, to: string, promotion?: UciMove["promotion"]) {
    try {
      const candidate = new Chess(game.fen());
      const move = candidate.move({ from, to, ...(promotion ? { promotion } : {}) });
      if (!move) return false;
      const activeGameId = gameId ?? createId();
      const playedByUser = game.turn() === playerColor;
      if (playedByUser) {
        const beforeAnalysis = engine.analysis?.fen === game.fen() ? engine.analysis : null;
        const recommendedLine = beforeAnalysis?.principalVariations.find((line) => line.moves[0]?.from === beforeAnalysis.bestMove?.from && line.moves[0]?.to === beforeAnalysis.bestMove?.to);
        setCoachFeedback(null);
        setShowCoachModal(true);
        setPendingCoach({
          gameId: activeGameId,
          ply: cursor + 1,
          fenBefore: game.fen(),
          fen: candidate.fen(),
          san: move.san,
          move: toUciMove(move),
          color: move.color,
          ...(beforeAnalysis ? { before: beforeAnalysis.score } : {}),
          ...(recommendedLine?.san?.[0] ? { bestMoveSan: recommendedLine.san[0] } : {}),
          alternatives: beforeAnalysis?.principalVariations ?? [],
        });
      }
      const uciMove = toUciMove(move);
      const nextTimeline = [...timeline.slice(0, cursor), uciMove];
      const playedAt = new Date().toISOString();
      setTimeline(nextTimeline);
      setMoveTimes([...moveTimes.slice(0, cursor), playedAt]);
      setCursor(nextTimeline.length);
      if (!gameId) {
        setGameId(activeGameId);
        setGameCreatedAt(playedAt);
      }
      setSelectedSquare(null);
      setPendingPromotion(null);
      setNotice("");
      return true;
    } catch {
      return false;
    }
  }

  function tryMove(from: string, to: string) {
    if (!isPlayersTurn || engineMovePending) return false;
    if (from === to) return false;
    const legal = game.moves({ square: from as Square, verbose: true }).some((move) => move.to === to);
    if (!legal) return false;
    if (isPromotion(from, to)) {
      setPendingPromotion({ from, to });
      setSelectedSquare(null);
      return false;
    }
    return commitMove(from, to);
  }

  function handleSquareClick(square: string) {
    setNotice("");
    if (pendingPromotion || !isPlayersTurn || engineMovePending || isGameOver) return;
    if (selectedSquare && moveTargets.includes(square as Square)) {
      tryMove(selectedSquare, square);
      return;
    }
    const piece = game.get(square as Square);
    if (piece && piece.color === game.turn() && !isGameOver) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  }

  function undo() {
    if (cursor === 0 || engineMovePending) return;
    setCursor(cursor - 1);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setNotice("");
  }

  function redo() {
    if (cursor >= timeline.length || engineMovePending) return;
    setCursor(cursor + 1);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setNotice("");
  }

  function restart() {
    startNewGame();
  }

  function startNewGame() {
    const sessionId = ++gameSessionRef.current;
    const now = new Date().toISOString();
    const nextPlayer = selectedSide === "random" ? (Math.random() < 0.5 ? "w" : "b") : selectedSide === "white" ? "w" : "b";
    setPlayerColor(nextPlayer);
    setGameId(createId());
    setGameCreatedAt(now);
    setGameSource("training");
    setInitialFen(START_FEN);
    setTimeline([]);
    setMoveTimes([]);
    setCursor(0);
    setFenDraft(START_FEN);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setFenError("");
    setNotice("");
    if (nextPlayer === "b") {
      setEngineMovePending(true);
      void engine.requestBestMove(START_FEN, opponentElo).then((move) => {
        if (gameSessionRef.current !== sessionId) return;
        setEngineMovePending(false);
        if (!move) {
          setNotice("Stockfish could not make an opening move. Check engine status and try again.");
          return;
        }
        setTimeline([move]);
        setMoveTimes([new Date().toISOString()]);
        setCursor(1);
      });
    } else {
      setEngineMovePending(false);
    }
  }

  async function makeEngineMove() {
    if (engineMovePending || isPlayersTurn || cursor < timeline.length || isGameOver) return;
    const sessionId = gameSessionRef.current;
    const positionFen = game.fen();
    setEngineMovePending(true);
    setNotice("");
    const move = await engine.requestBestMove(positionFen, opponentElo);
    if (gameSessionRef.current !== sessionId) return;
    setEngineMovePending(false);
    if (!move) {
      setNotice("Stockfish could not find a legal move in this position.");
      return;
    }
    if (!commitMove(move.from, move.to, move.promotion)) {
      setNotice("Stockfish returned a move that could not be applied. Try continuing again.");
    }
  }

  function resumeSavedGame(saved: ChessGame, replayFromStart = false) {
    gameSessionRef.current += 1;
    const viewPly = replayFromStart ? 0 : Math.max(0, Math.min(saved.moves.length, saved.viewPly ?? saved.moves.length));
    setInitialFen(saved.initialFen);
    setTimeline(saved.moves.map((move) => move.uci));
    setMoveTimes(saved.moves.map((move) => move.playedAt));
    setCursor(viewPly);
    setOrientation(saved.boardOrientation ?? "white");
    setPlayerColor(saved.playerColor ?? "w");
    setSelectedSide(saved.playerColor === "b" ? "black" : "white");
    if (saved.opponentElo) setOpponentElo(saved.opponentElo);
    setGameId(saved.id);
    setGameCreatedAt(saved.createdAt);
    setGameSource(saved.source);
    setFenDraft(saved.initialFen);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setEngineMovePending(false);
    setFenError("");
    setNotice("");
  }

  function removeSavedGame(saved: ChessGame) {
    try {
      deleteSavedGame(saved.id);
      setSavedGames(listSavedGames());
      if (gameId === saved.id) {
        setGameId(null);
        setGameCreatedAt(null);
      }
    } catch {
      setSaveError("Could not remove this game from local storage.");
    }
  }

  function loadFen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (engineMovePending) return;
    try {
      const loaded = new Chess(fenDraft.trim());
      setInitialFen(loaded.fen());
      setTimeline([]);
      setMoveTimes([]);
      setCursor(0);
      const now = new Date().toISOString();
      setGameId(createId());
      setGameCreatedAt(now);
      setGameSource("position");
      setSelectedSquare(null);
      setPendingPromotion(null);
      setFenDraft(loaded.fen());
      setFenError("");
      setNotice("Position loaded");
      setShowFenForm(false);
    } catch {
      setFenError("That FEN is not valid. Check all six fields and try again.");
    }
  }

  function loadPgn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (engineMovePending) return;
    try {
      const imported = new Chess();
      imported.loadPgn(pgnDraft.trim());
      const headers = imported.header();
      const startFen = headers.SetUp === "1" && headers.FEN ? new Chess(headers.FEN).fen() : START_FEN;
      const importedMoves = imported.history({ verbose: true }).map((move) => ({
        from: move.from,
        to: move.to,
        ...(move.promotion === "q" || move.promotion === "r" || move.promotion === "b" || move.promotion === "n" ? { promotion: move.promotion } : {}),
      }));
      const now = new Date().toISOString();
      setInitialFen(startFen);
      setTimeline(importedMoves);
      setMoveTimes(importedMoves.map(() => now));
      setCursor(importedMoves.length);
      setGameId(createId());
      setGameCreatedAt(now);
      setGameSource("pgn-import");
      setSelectedSquare(null);
      setPendingPromotion(null);
      setPlayerColor("w");
      setSelectedSide("white");
      setFenDraft(startFen);
      setPgnError("");
      setNotice("PGN imported");
      setShowPgnForm(false);
    } catch {
      setPgnError("Could not read this PGN. Check the move notation and try again.");
    }
  }

  function exportPgn() {
    const exportGame = new Chess(initialFen);
    exportGame.header("Event", "Chess Trainer");
    if (initialFen !== START_FEN) {
      exportGame.header("SetUp", "1");
      exportGame.header("FEN", initialFen);
    }
    timeline.slice(0, cursor).forEach((move) => {
      exportGame.move({ from: move.from, to: move.to, promotion: move.promotion });
    });
    const pgn = exportGame.pgn({ maxWidth: 80 });
    const blob = new Blob([pgn || "[Event \"Chess Trainer\"]\n[Result \"*\"]\n\n*"], { type: "application/x-chess-pgn" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chess-game-${new Date().toISOString().slice(0, 10)}.pgn`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const status = getGameStatus(game, cursor, timeline.length, playerColor, engineMovePending);
  const isEngineTurn = !isPlayersTurn && cursor === timeline.length && !isGameOver;
  const evaluation = engine.analysis?.score;
  const whiteEvaluationPercent = evaluation?.mate !== undefined
    ? evaluation.mate > 0 ? 100 : evaluation.mate < 0 ? 0 : 50
    : Math.max(0, Math.min(100, 50 + (evaluation?.cp ?? 0) / 10));
  const movePairs: { number: number; white?: Move; black?: Move }[] = [];
  history.forEach((move, index) => {
    const pair = Math.floor(index / 2);
    if (!movePairs[pair]) movePairs[pair] = { number: Math.floor(index / 2) + 1 };
    if (move.color === "w") movePairs[pair].white = move;
    else movePairs[pair].black = move;
  });

  useEffect(() => {
    if (!gameId || !gameCreatedAt) return;
    try {
      const replay = new Chess(initialFen);
      const savedMoves: RecordedMove[] = timeline.map((uci, index) => {
        const fenBefore = replay.fen();
        const move = replay.move({ from: uci.from, to: uci.to, promotion: uci.promotion });
        return {
          ply: index + 1,
          color: move.color,
          san: move.san,
          uci: toUciMove(move),
          fenBefore,
          fenAfter: replay.fen(),
          playedAt: moveTimes[index] ?? gameCreatedAt,
        };
      });
      const result = resultFor(replay);
      const record: ChessGame = {
        id: gameId,
        createdAt: gameCreatedAt,
        updatedAt: new Date().toISOString(),
        initialFen,
        currentFen: game.fen(),
        moves: savedMoves,
        viewPly: cursor,
        boardOrientation: orientation,
        result,
        ...(result === "*" ? {} : { endReason: endReasonFor(replay) }),
        source: gameSource,
        playerColor,
        opponent: "stockfish",
        opponentElo,
      };
      saveGame(record);
      setSavedGames(listSavedGames());
      setSaveError("");
    } catch {
      setSaveError("This game could not be saved in browser storage.");
    }
  }, [game, gameCreatedAt, gameId, gameSource, initialFen, moveTimes, opponentElo, orientation, playerColor, timeline, cursor]);

  useEffect(() => {
    if (!pendingCoach || engine.analysis?.fen !== pendingCoach.fen) return;
    const after = engine.analysis.score;
    const beforeValue = pendingCoach.before ? scoreForColor(pendingCoach.before, pendingCoach.color) : null;
    const afterValue = scoreForColor(after, pendingCoach.color);
    const lossCp = beforeValue === null ? 0 : Math.max(0, Math.round((beforeValue - afterValue) * 100));
    const alternatives = pendingCoach.alternatives
      .filter((line) => line.moves[0] && (line.moves[0].from !== pendingCoach.move.from || line.moves[0].to !== pendingCoach.move.to || line.moves[0].promotion !== pendingCoach.move.promotion))
      .slice(0, preferences.alternativeCount);
    const classification = pendingCoach.before ? classifyMoveLoss(lossCp) : "Position reviewed";
    const best = alternatives[0];
    const topMove = pendingCoach.bestMoveSan;
    const summary = !pendingCoach.before
      ? `You played ${pendingCoach.san}. Stockfish has evaluated the resulting position as ${formatScore(after)} from White's point of view.`
      : topMove && topMove === pendingCoach.san
        ? `You played Stockfish's top choice, ${pendingCoach.san}. The move keeps the position on the engine's preferred path.`
        : lossCp <= 15
          ? `This looks sound. Stockfish's evaluation barely changed after ${pendingCoach.san}, so the move keeps the position's balance.`
          : lossCp <= 35
            ? `This is playable. Stockfish sees a slightly stronger option, but ${pendingCoach.san} gives away very little.`
            : lossCp <= 70
              ? `This is a small inaccuracy. ${pendingCoach.san} lets your opponent improve their position a little.`
              : lossCp <= 150
                ? `This move gives away a noticeable part of your advantage. ${topMove ? `Stockfish preferred ${topMove}, which keeps more pressure.` : "Look for a move that keeps more pressure."}`
                : `This is a serious mistake. It gives your opponent a major opportunity${topMove ? `; Stockfish preferred ${topMove}` : ""}.`;
    const whyItWorks = topMove && topMove === pendingCoach.san
      ? `You found Stockfish's first choice, ${topMove}. That is the engine's strongest continuation here.`
      : pendingCoach.before
        ? `After your move, the position evaluates to ${formatScore(after)} for White. ${lossCp <= 15 ? "The engine sees no meaningful loss in the position." : "Stockfish found a way to keep more of the advantage."}`
        : `Stockfish finished checking the position. Its current evaluation is ${formatScore(after)} for White.`;
    setCoachFeedback({ san: pendingCoach.san, classification, before: pendingCoach.before ?? after, after, lossCp, alternatives, summary, ai: { summary, why: whyItWorks, accomplishes: [], weaknesses: topMove && topMove !== pendingCoach.san ? [`Stockfish preferred ${topMove}.`] : [], missedOpportunities: [], threats: [], longTermPlan: "Compare the engine's preferred move with the position after your choice." } });
    const weaknessId = pendingCoach.gameId + ":" + pendingCoach.ply;
    const baseCategory: WeaknessCategory = pendingCoach.ply <= 20 ? "opening-inaccuracy" : "calculation-error";
    if (lossCp >= 70) {
      saveWeakness({
        id: weaknessId,
        gameId: pendingCoach.gameId,
        detectedAt: new Date().toISOString(),
        fen: pendingCoach.fenBefore,
        move: pendingCoach.move,
        ...(best?.moves[0] ? { betterMove: best.moves[0] } : {}),
        evaluationLossCp: lossCp,
        explanation: summary,
        category: baseCategory,
        severity: lossCp >= 150 ? "major" : "moderate",
      });
    }
    if (!pendingCoach.before) return;
    const requestId = ++coachRequestRef.current;
    void fetch("/api/coach", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fenBefore: pendingCoach.fenBefore,
        fenAfter: pendingCoach.fen,
        moveSan: pendingCoach.san,
        moveUci: pendingCoach.move,
        moveHistory: history.map((move) => ({ san: move.san, color: move.color, from: move.from, to: move.to })),
        engine: {
          evaluationBefore: pendingCoach.before,
          evaluationAfter: after,
          candidates: pendingCoach.alternatives.map((line) => ({ san: line.san, moves: line.moves, score: line.score })),
          evaluationLossCp: lossCp,
        },
        player: { approximateElo: preferences.approximateElo, knownWeaknesses: [] },
        preferences: { coachingMode: preferences.coachingMode, explanationDetail: preferences.explanationDetail, alternativeCount: preferences.alternativeCount, language: preferences.language },
      }),
    }).then(async (response) => {
      if (!response.ok) throw new Error("coaching API unavailable");
      const payload = await response.json() as { feedback?: LocalCoachFeedback["ai"] };
      if (requestId !== coachRequestRef.current || !payload.feedback) return;
      setCoachFeedback((current) => current && ({
        ...current,
        summary: payload.feedback?.summary ?? current.summary,
        ai: payload.feedback,
      }));
      if (lossCp >= 70) {
        const explanation = [payload.feedback.why, ...payload.feedback.weaknesses, ...payload.feedback.missedOpportunities].join(" ");
        saveWeakness({
          id: weaknessId,
          gameId: pendingCoach.gameId,
          detectedAt: new Date().toISOString(),
          fen: pendingCoach.fenBefore,
          move: pendingCoach.move,
          ...(alternatives[0]?.moves[0] ? { betterMove: alternatives[0].moves[0] } : {}),
          evaluationLossCp: lossCp,
          explanation: explanation || summary,
          category: weaknessCategoryFromText(explanation, baseCategory),
          severity: lossCp >= 150 ? "major" : "moderate",
        });
      }
    }).catch(() => {
      // The local Stockfish feedback remains visible when the optional GPT service is unavailable.
    });
    setPendingCoach(null);
  }, [engine.analysis, game, history, pendingCoach, preferences.alternativeCount, preferences.approximateElo, preferences.coachingMode, preferences.explanationDetail, preferences.language]);

  useEffect(() => {
    if (preferences.automaticContinuation && isEngineTurn && engine.status === "ready" && engine.analysis?.fen === game.fen() && !engineMovePending) {
      void makeEngineMove();
    }
  }, [preferences.automaticContinuation, isEngineTurn, engine.status, engine.analysis?.fen, game, engineMovePending]);

  return (
    <div className="play-page">
      <div className="play-heading-row">
        <div>
          <button className="back-link" onClick={onBack}>← Dashboard</button>
          <div className="eyebrow"><span className="eyebrow-line" /> PLAY &amp; LEARN</div>
          <h1>At the board<span className="accent-dot">.</span></h1>
          <p className="welcome-subtitle">A focused place to play through positions and decisions.</p>
        </div>
        <div className="local-game-pill"><span /> LOCAL BOARD</div>
      </div>

      <div className="play-layout">
        <section className="board-column" aria-label="Chessboard and controls">
          <div className="board-player-row"><div className="player-piece black-player-piece">♚</div><div className="player-info"><strong>Black{playerColor === "b" ? " · You" : " · Stockfish"}</strong><span>{game.turn() === "b" && !isGameOver ? engineMovePending ? "Thinking…" : playerColor === "b" ? "To move" : "Engine to move" : "Waiting"}</span></div><div className="turn-indicator">{game.turn() === "b" && !isGameOver ? playerColor === "b" ? "YOUR TURN" : "STOCKFISH" : ""}</div></div>
          <div className="board-evaluation-wrap">
            <div className="evaluation-rail" role="img" aria-label={`Stockfish evaluation ${formatScore(evaluation)}`} title={`Stockfish: ${formatScore(evaluation)}`}>
              <div className="evaluation-track"><div className="evaluation-white" style={{ height: `${whiteEvaluationPercent}%` }} /></div>
              <span className="evaluation-label">{formatScore(evaluation)}</span>
            </div>
          <div className="chessboard-frame">
            <Chessboard
              options={{
                id: "personal-chess-board",
                position: game.fen(),
                boardOrientation: orientation,
                allowDragging: !isGameOver && !pendingPromotion,
                showNotation: true,
                showAnimations: true,
                animationDurationInMs: 140,
                squareStyles,
                canDragPiece: ({ piece }) => piece.pieceType[0] === game.turn() && game.turn() === playerColor && !isGameOver && !engineMovePending,
                onPieceDrop: ({ sourceSquare, targetSquare }) => targetSquare ? tryMove(sourceSquare, targetSquare) : false,
                onSquareClick: ({ square }) => handleSquareClick(square),
              }}
            />
            {pendingPromotion && <div className="promotion-overlay"><div className="promotion-dialog"><div className="promotion-title">Choose promotion</div><div className="promotion-options">{PROMOTIONS.map((choice) => <button key={choice.value} aria-label={`Promote to ${choice.label}`} onClick={() => commitMove(pendingPromotion.from, pendingPromotion.to, choice.value)}>{choice.icon}<span>{choice.label}</span></button>)}</div><button className="cancel-promotion" onClick={() => setPendingPromotion(null)}>Cancel</button></div></div>}
          </div>
          </div>
          <div className="board-player-row board-player-bottom"><div className="player-piece white-player-piece">♔</div><div className="player-info"><strong>White{playerColor === "w" ? " · You" : " · Stockfish"}</strong><span>{game.turn() === "w" && !isGameOver ? engineMovePending ? "Thinking…" : playerColor === "w" ? "To move" : "Engine to move" : "Waiting"}</span></div><div className="turn-indicator">{game.turn() === "w" && !isGameOver ? playerColor === "w" ? "YOUR TURN" : "STOCKFISH" : ""}</div></div>

          <div className="board-controls">
            <div className="move-navigation" aria-label="Move navigation">
              <button title="Undo move" aria-label="Undo move" onClick={undo} disabled={cursor === 0 || engineMovePending}>|‹</button>
              <button title="Previous move" aria-label="Previous move" onClick={undo} disabled={cursor === 0 || engineMovePending}>‹</button>
              <span>{cursor} <i>/</i> {timeline.length}</span>
              <button title="Next move" aria-label="Next move" onClick={redo} disabled={cursor >= timeline.length || engineMovePending}>›</button>
              <button title="Go to latest move" aria-label="Go to latest move" onClick={() => setCursor(timeline.length)} disabled={cursor >= timeline.length || engineMovePending}>›|</button>
            </div>
            <div className="board-actions">
              <button onClick={() => setOrientation(orientation === "white" ? "black" : "white")} title="Flip board"><span>↻</span><span className="control-label">Flip</span></button>
              <button onClick={restart} title="Restart game" disabled={engineMovePending}><span>⟲</span><span className="control-label">Restart</span></button>
              <button onClick={exportPgn} title="Export PGN"><span>⇩</span><span className="control-label">Export</span></button>
            </div>
          </div>
          <div className="fen-control">
            <button onClick={() => { setFenDraft(game.fen()); setFenError(""); setShowFenForm(!showFenForm); }} disabled={engineMovePending}><span>⌘</span> Load position from FEN <span className="fen-chevron">{showFenForm ? "−" : "+"}</span></button>
            {showFenForm && <form className="fen-form" onSubmit={loadFen}><label htmlFor="fen-input">FEN position</label><textarea id="fen-input" value={fenDraft} onChange={(event) => setFenDraft(event.target.value)} rows={2} spellCheck={false} disabled={engineMovePending} />{fenError && <p className="fen-error">{fenError}</p>}<div><button type="button" className="fen-cancel" onClick={() => setShowFenForm(false)}>Cancel</button><button type="submit" className="fen-submit" disabled={engineMovePending}>Load position</button></div></form>}
          </div>
          <div className="fen-control pgn-control">
            <button onClick={() => { setPgnError(""); setShowPgnForm(!showPgnForm); }} disabled={engineMovePending}><span>⇧</span> Import game from PGN <span className="fen-chevron">{showPgnForm ? "−" : "+"}</span></button>
            {showPgnForm && <form className="fen-form" onSubmit={loadPgn}><label htmlFor="pgn-input">PGN game</label><textarea id="pgn-input" value={pgnDraft} onChange={(event) => setPgnDraft(event.target.value)} rows={5} spellCheck={false} placeholder={'[Event "Training game"]\n\n1. e4 e5 2. Nf3 Nc6'} disabled={engineMovePending} />{pgnError && <p className="fen-error">{pgnError}</p>}<div><button type="button" className="fen-cancel" onClick={() => setShowPgnForm(false)}>Cancel</button><button type="submit" className="fen-submit" disabled={engineMovePending || !pgnDraft.trim()}>Import PGN</button></div></form>}
          </div>
        </section>

        <aside className="game-sidebar">
          <section className="game-panel opponent-panel">
            <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">NEW GAME</div><h2>Choose your opponent</h2></div><span className="opponent-icon">♟</span></div>
            <div className="side-choice" role="group" aria-label="Choose your color">
              {(["white", "black", "random"] as const).map((side) => <button key={side} className={selectedSide === side ? "selected" : ""} onClick={() => setSelectedSide(side)} aria-pressed={selectedSide === side}>{side === "white" ? "White" : side === "black" ? "Black" : "Random"}</button>)}
            </div>
            <div className="strength-heading"><label htmlFor="opponent-strength">Opponent strength</label><strong>{opponentElo}</strong></div>
            <input id="opponent-strength" className="strength-slider" type="range" min="1320" max="2800" step="20" value={opponentElo} onChange={(event) => setOpponentElo(Number(event.target.value))} />
            <div className="strength-range"><span>1320 · engine minimum</span><span>2800</span></div>
            <p className="strength-footnote">Stockfish’s supported Elo control starts at 1320. Its rating is an approximate playing target.</p>
            <button className="start-game-button" onClick={startNewGame} disabled={engineMovePending}><span>{engineMovePending ? "Stockfish is preparing…" : "Start new game"}</span><span>↗</span></button>
          </section>
          <section className="game-panel engine-panel">
            <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">POSITION EVALUATION</div><h2>Stockfish analysis</h2></div><span className={`engine-state-chip ${engine.status}`}><i />{engine.status === "loading" ? "LOADING" : engine.status === "analyzing" ? "ANALYZING" : engine.status === "error" ? "OFFLINE" : "READY"}</span></div>
            <div className="engine-score-row"><strong>{formatScore(evaluation)}</strong><span>{engine.analysis ? `DEPTH ${engine.analysis.depth}` : "AWAITING ANALYSIS"}</span></div>
            {engine.error ? <p className="engine-error">{engine.error}</p> : engine.analysis?.principalVariations.length ? <div className="engine-lines">{engine.analysis.principalVariations.map((variation, index) => <div className="engine-line" key={`${variation.moves[0]?.from}-${variation.moves[0]?.to}-${index}`}><span className="engine-line-number">{index + 1}</span><div><strong>{variation.san?.slice(0, 7).join(" ") || "No legal continuation"}</strong><span>{formatScore(variation.score)} · principal variation</span></div></div>)}</div> : <p className="engine-waiting">The local engine is evaluating this position. Analysis stays on this device.</p>}
            {isEngineTurn && <button className="engine-play-button" onClick={() => void makeEngineMove()} disabled={engineMovePending || engine.status === "loading" || engine.status === "error"}><span>{engineMovePending ? "Stockfish is thinking…" : "Continue · Stockfish move"}</span><span>↗</span></button>}
          </section>
          {showCoachModal && pendingCoach && <div className="coach-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setShowCoachModal(false); setPendingCoach(null); } }}>
            <section className="game-panel coach-feedback-panel coach-modal" role="dialog" aria-modal="true" aria-labelledby="move-review-title">
              <button className="coach-modal-close" aria-label="Close move analysis" onClick={() => { setShowCoachModal(false); setPendingCoach(null); }}>×</button>
              <div className="eyebrow small-eyebrow">YOUR MOVE · STOCKFISH REVIEW</div>
              <h2 id="move-review-title">{coachFeedback ? `${coachFeedback.san} · ${coachFeedback.classification}` : `${pendingCoach.san} · Analysing`}</h2>
              {!coachFeedback ? <p className="coach-modal-loading">Stockfish is checking your move. Your game will continue automatically.</p> : <>
                <div className="coach-evaluation"><span>{formatScore(coachFeedback.before)}</span><i>→</i><strong>{formatScore(coachFeedback.after)}</strong><small>White's evaluation</small></div>
                <p className="coach-modal-summary">{coachFeedback.ai?.summary ?? coachFeedback.summary}</p>
                <div className="coach-human-grid">
                  <div><strong>Why it works</strong><p>{coachFeedback.ai?.why ?? coachFeedback.summary}</p></div>
                  <div><strong>What could be better</strong><p>{coachFeedback.ai?.weaknesses.length ? coachFeedback.ai.weaknesses.join(" ") : pendingCoach.bestMoveSan && pendingCoach.bestMoveSan !== pendingCoach.san ? `Stockfish preferred ${pendingCoach.bestMoveSan}. That move keeps more of the current advantage.` : "Stockfish did not find a major improvement over your move."}</p></div>
                </div>
                {coachFeedback.ai && <div className="ai-coach-details">{coachFeedback.ai.accomplishes.length > 0 && <div><strong>What your move accomplishes</strong><ul>{coachFeedback.ai.accomplishes.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}{coachFeedback.ai.threats.length > 0 && <div><strong>Watch for</strong><ul>{coachFeedback.ai.threats.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}{coachFeedback.ai.longTermPlan && <p><strong>Plan:</strong> {coachFeedback.ai.longTermPlan}</p>}</div>}
                {coachFeedback.alternatives.length > 0 && <div className="coach-alternatives"><strong>Other engine choices</strong>{coachFeedback.alternatives.slice(0, preferences.alternativeCount).map((line, index) => <div key={`${line.moves[0]?.from}-${line.moves[0]?.to}-${index}`}><code>{line.san?.slice(0, 5).join(" ")}</code><span>{formatScore(line.score)}</span></div>)}</div>}
              </>}
              <button className="coach-modal-continue" onClick={() => { setShowCoachModal(false); setPendingCoach(null); }}>{coachFeedback ? "Continue game" : "Continue while it analyses"}</button>
            </section>
          </div>}
          <section className="game-panel game-status-panel">
            <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">GAME STATUS</div><h2>{status.title}</h2></div><span className={`game-status-dot ${isGameOver ? "finished" : ""}`} /></div>
            <p className="game-status-copy">{status.detail}</p>
            <div className="game-status-meta"><span>POSITION</span><code>{cursor === 0 ? "START" : `MOVE ${Math.ceil(cursor / 2)}`}</code><span className="meta-divider" /><span>TURN</span><code>{game.turn() === "w" ? "WHITE" : "BLACK"}</code></div>
          </section>

          <section className="game-panel move-list-panel">
            <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">NOTATION</div><h2>Move history</h2></div><span className="move-count">{history.length} PLY</span></div>
            <div className="move-list" aria-live="polite">
              {movePairs.length === 0 ? <div className="empty-moves"><span>♙</span><strong>The board is yours.</strong><p>Click a piece to see its legal squares, or drag it to make a move.</p></div> : movePairs.map((pair, index) => <div className={`move-pair ${Math.floor((cursor - 1) / 2) === index && cursor > 0 ? "current-pair" : ""}`} key={pair.number}><span className="move-number">{pair.number}.</span>{pair.white && <button className={`move-san ${cursor === index * 2 + 1 ? "move-current" : ""}`} onClick={() => setCursor(index * 2 + 1)} disabled={engineMovePending}>{pair.white.san}</button>}{pair.black && <button className={`move-san ${cursor === index * 2 + 2 ? "move-current" : ""}`} onClick={() => setCursor(index * 2 + 2)} disabled={engineMovePending}>{pair.black.san}</button>}</div>)}
            </div>
            <div className="move-list-footer"><span><i /> LEGAL MOVES ONLY</span><button onClick={exportPgn} disabled={cursor === 0}>Export PGN <span>↗</span></button></div>
          </section>

          <section className="game-panel saved-games-panel">
            <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">LOCAL HISTORY</div><h2>Saved games</h2></div><span className="move-count">{savedGames.length} SAVED</span></div>
            {saveError && <p className="storage-error">{saveError}</p>}
            {savedGames.length === 0 ? <div className="saved-empty"><span>▤</span><p>Your games are saved on this device as you play.</p></div> : <div className="saved-game-list">{savedGames.slice(0, 8).map((saved) => <div className={`saved-game-item ${saved.id === gameId ? "saved-game-active" : ""}`} key={saved.id}>
              <div className="saved-game-top"><div><strong>{saved.source === "position" ? "FEN position" : saved.source === "pgn-import" ? "Imported PGN" : "Training game"}</strong><span>{formatSavedDate(saved.updatedAt)} · {saved.moves.length} {saved.moves.length === 1 ? "ply" : "plies"}</span></div><button className="delete-saved-game" aria-label={`Delete saved game from ${formatSavedDate(saved.updatedAt)}`} title="Delete saved game" onClick={() => removeSavedGame(saved)} disabled={engineMovePending}>×</button></div>
              <div className="saved-game-meta"><span>{saved.playerColor === "b" ? "Black" : "White"}</span><span>vs Stockfish {saved.opponentElo ?? ""}</span><span className="saved-game-result">{saved.result === "*" ? "IN PROGRESS" : saved.result}</span></div>
              <div className="saved-game-actions"><button onClick={() => resumeSavedGame(saved)} disabled={engineMovePending}>Resume</button><button onClick={() => resumeSavedGame(saved, true)} disabled={engineMovePending}>Replay</button></div>
            </div>)}</div>}
          </section>

          <section className="game-panel position-panel">
            <div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">POSITION TOOLS</div><h2>Keep exploring</h2></div><span className="position-tools-icon">⌕</span></div>
            <p>Load any FEN position, or rewind through your game to revisit a decision.</p>
            <div className="position-tool-actions"><button onClick={() => { setFenDraft(game.fen()); setFenError(""); setShowFenForm(true); }} disabled={engineMovePending}>Load FEN <span>↗</span></button><button onClick={undo} disabled={cursor === 0 || engineMovePending}>Review last move <span>←</span></button></div>
            {notice && <div className="inline-notice">✓ {notice}</div>}
          </section>

          <div className="engine-next-note"><span className="engine-note-icon">✳</span><div><strong>Calculation stays on your device</strong><p>Stockfish evaluates positions locally. Move-by-move coaching is the next layer.</p></div></div>
        </aside>
      </div>
    </div>
  );
}

function getGameStatus(game: Chess, cursor: number, timelineLength: number, playerColor: "w" | "b", engineMovePending: boolean) {
  if (game.isCheckmate()) return { title: game.turn() === "w" ? "Black wins by checkmate" : "White wins by checkmate", detail: "The king has no legal escape. This game is complete." };
  if (game.isStalemate()) return { title: "Draw by stalemate", detail: "There are no legal moves, and the king is not in check." };
  if (game.isThreefoldRepetition()) return { title: "Draw by repetition", detail: "The same position has occurred three times." };
  if (game.isInsufficientMaterial()) return { title: "Draw by insufficient material", detail: "Neither side has enough material to force checkmate." };
  if (game.isDraw()) return { title: "Draw", detail: "The position is drawn under the rules of chess." };
  if (cursor < timelineLength) return { title: "Reviewing position", detail: "You are viewing an earlier point in this game." };
  if (game.turn() !== playerColor) return engineMovePending ? { title: "Stockfish is thinking", detail: "The engine is choosing its move at the selected strength." } : { title: "Stockfish to move", detail: "Review the evaluation, then continue when you are ready." };
  if (game.isCheck()) return { title: `${game.turn() === "w" ? "White" : "Black"} is in check`, detail: "The checked side must respond to the attack on its king." };
  return { title: "Game in progress", detail: "Both kings are safe. Choose a piece to see its legal moves." };
}

function formatScore(score: { cp?: number; mate?: number } | undefined) {
  if (!score) return "—";
  if (score.mate !== undefined) return score.mate > 0 ? `M${score.mate}` : score.mate < 0 ? `−M${Math.abs(score.mate)}` : "M0";
  const pawns = (score.cp ?? 0) / 100;
  return `${pawns > 0 ? "+" : pawns < 0 ? "−" : ""}${Math.abs(pawns).toFixed(2)}`;
}

function scoreForColor(score: EngineScore, color: "w" | "b") {
  const whiteScore = score.mate === undefined
    ? (score.cp ?? 0) / 100
    : Math.sign(score.mate) * (100 - Math.min(99, Math.abs(score.mate)));
  return color === "w" ? whiteScore : -whiteScore;
}

function classifyMoveLoss(lossCp: number) {
  if (lossCp <= 15) return "Excellent";
  if (lossCp <= 35) return "Good";
  if (lossCp <= 70) return "Inaccuracy";
  if (lossCp <= 150) return "Mistake";
  return "Blunder";
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `game-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function resultFor(game: Chess): ChessGame["result"] {
  if (game.isCheckmate()) return game.turn() === "w" ? "0-1" : "1-0";
  if (game.isDraw()) return "1/2-1/2";
  return "*";
}

function endReasonFor(game: Chess): ChessGame["endReason"] {
  if (game.isCheckmate()) return "checkmate";
  if (game.isStalemate()) return "stalemate";
  if (game.isThreefoldRepetition()) return "threefold-repetition";
  if (game.isInsufficientMaterial()) return "insufficient-material";
  if (game.isDraw()) return "fifty-move-rule";
  return "unknown";
}

function formatSavedDate(date: string) {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Saved game";
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
