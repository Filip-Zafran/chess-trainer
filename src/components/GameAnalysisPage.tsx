import { useMemo, useState, type ChangeEvent } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import type { ChessGame, UciMove } from "../shared/chess";
import { useStockfish } from "../hooks/useStockfish";
import { saveGame } from "../storage/gameStore";
import { readPreferences } from "../storage/preferences";

type ImportedAnalysis = { game: ChessGame; headers: Record<string, string> };

export function GameAnalysisPage() {
  const [pgn, setPgn] = useState("");
  const [loaded, setLoaded] = useState<ImportedAnalysis | null>(null);
  const [ply, setPly] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const preferences = readPreferences();
  const selectedPosition = useMemo(() => {
    if (!loaded) return new Chess();
    const board = new Chess(loaded.game.initialFen);
    loaded.game.moves.slice(0, ply).forEach((move) => board.move({ from: move.uci.from, to: move.uci.to, promotion: move.uci.promotion }));
    return board;
  }, [loaded, ply]);
  const engine = useStockfish(selectedPosition.fen(), preferences.analysisDepth);
  const score = engine.analysis?.score;
  const scoreLabel = !score ? "—" : score.mate !== undefined ? "M" + score.mate : ((score.cp ?? 0) / 100).toFixed(2);

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPgn(await file.text());
    setNotice("PGN loaded into the editor.");
    setError("");
  }

  function analyze() {
    try {
      const board = new Chess();
      board.loadPgn(pgn.trim());
      const headers = board.header();
      const initialFen = headers.SetUp === "1" && headers.FEN ? new Chess(headers.FEN).fen() : new Chess().fen();
      const replay = new Chess(initialFen);
      const moves = board.history({ verbose: true }).map((move, index) => {
        const fenBefore = replay.fen();
        const applied = replay.move({ from: move.from, to: move.to, promotion: move.promotion });
        return { ply: index + 1, color: applied.color, san: applied.san, uci: { from: applied.from, to: applied.to, ...(applied.promotion ? { promotion: applied.promotion } : {}) } as UciMove, fenBefore, fenAfter: replay.fen(), playedAt: new Date().toISOString() };
      });
      const now = new Date().toISOString();
      const imported: ChessGame = { id: globalThis.crypto?.randomUUID?.() ?? "import-" + Date.now(), createdAt: now, updatedAt: now, initialFen, currentFen: replay.fen(), moves, result: headers.Result === "1-0" || headers.Result === "0-1" || headers.Result === "1/2-1/2" ? headers.Result : "*", source: "pgn-import", opponent: "analysis-only" };
      saveGame(imported);
      setLoaded({ game: imported, headers: Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => typeof entry[1] === "string")) });
      setPly(0);
      setError("");
      setNotice("Game loaded and saved locally. Select a move to inspect its resulting position.");
    } catch {
      setError("Could not parse this PGN. Check that the moves are complete and legal.");
      setNotice("");
    }
  }

  return <section className="opening-page">
    <div className="eyebrow"><span className="eyebrow-line" /> REVIEW THE DECISIONS</div>
    <h1>Game analysis<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">Import a PGN, replay its positions, and inspect each selected position with Stockfish.</p>
    {!loaded && <section className="game-panel analysis-import-panel"><label className="settings-field"><span>Paste a PGN</span><textarea rows={9} value={pgn} onChange={(event) => setPgn(event.target.value)} placeholder={'[Event "Training game"]\n\n1. e4 e5 2. Nf3 Nc6'} /></label><div className="opening-actions"><label className="secondary-button file-pick">Choose PGN file<input type="file" accept=".pgn,.txt,text/plain" onChange={(event) => void readFile(event)} /></label><button className="fen-submit" disabled={!pgn.trim()} onClick={analyze}>Load game</button></div>{error && <p className="fen-error">{error}</p>}{notice && <p className="inline-notice">{notice}</p>}</section>}
    {loaded && <><div className="analysis-game-heading"><strong>{loaded.headers.Event ?? "Imported game"}</strong><span>{loaded.headers.White ?? "White"} — {loaded.headers.Black ?? "Black"} · {loaded.game.moves.length} half-moves</span><button onClick={() => { setLoaded(null); setPgn(""); setNotice(""); }}>Import another</button></div>
      <div className="opening-layout">
        <div className="opening-board"><Chessboard options={{ id: "game-analysis-board", position: selectedPosition.fen(), boardOrientation: "white", allowDragging: false, showNotation: true }} /></div>
        <div className="game-sidebar">
          <section className="game-panel"><div className="game-panel-heading"><div><div className="eyebrow small-eyebrow">POSITION REVIEW</div><h2>{ply === 0 ? "Initial position" : "After " + loaded.game.moves[ply - 1].san}</h2></div><span className={`engine-state-chip ${engine.status}`}><i />{engine.status}</span></div>
            <div className="engine-score-row"><strong>{scoreLabel}</strong><span>{engine.analysis ? "DEPTH " + engine.analysis.depth : "ANALYZING POSITION"}</span></div>
            {engine.error && <p className="engine-error">{engine.error}</p>}
            {engine.analysis?.principalVariations.map((line, index) => <div className="engine-line" key={index}><span className="engine-line-number">{index + 1}</span><div><strong>{line.san?.slice(0, 8).join(" ")}</strong></div></div>)}
            <p className="coach-method">This is an evaluation of the selected position. Move-by-move accuracy and loss require paired before/after analysis and are not inferred here.</p>
          </section>
          <section className="game-panel"><div className="eyebrow small-eyebrow">MOVE LIST</div><div className="analysis-moves"><button className={ply === 0 ? "selected" : ""} onClick={() => setPly(0)}>Start</button>{loaded.game.moves.map((move, index) => <button className={ply === index + 1 ? "selected" : ""} key={move.ply} onClick={() => setPly(index + 1)}>{Math.ceil((index + 1) / 2)}{move.color === "w" ? "." : "…"} {move.san}</button>)}</div></section>
        </div>
      </div>
    </>}
  </section>;
}
