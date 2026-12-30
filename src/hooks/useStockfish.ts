import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import type { EngineAnalysis, EngineScore, PrincipalVariation, UciMove } from "../shared/chess";

export type EngineStatus = "loading" | "ready" | "analyzing" | "error";

export interface StockfishState {
  status: EngineStatus;
  analysis: EngineAnalysis | null;
  error: string | null;
  requestBestMove: (fen: string, elo: number) => Promise<UciMove | null>;
}

interface PlayRequest {
  fen: string;
  elo: number;
  resolve: (move: UciMove | null) => void;
}

interface ParsedInfo {
  depth: number;
  nodes?: number;
  multipv: number;
  variation: PrincipalVariation;
}

const MAX_VARIATIONS = 3;

export function useStockfish(fen: string, depth: number): StockfishState {
  const [status, setStatus] = useState<EngineStatus>("loading");
  const [analysis, setAnalysis] = useState<EngineAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const latestFenRef = useRef(fen);
  const activeFenRef = useRef<string | null>(null);
  const pendingFenRef = useRef<string | null>(null);
  const searchDepthRef = useRef(depth);
  const activeDepthRef = useRef<number | null>(null);
  const searchingRef = useRef(false);
  const engineReadyRef = useRef(false);
  const linesRef = useRef<Map<number, ParsedInfo>>(new Map());
  const taskRef = useRef<"analysis" | "play">("analysis");
  const pendingPlayRef = useRef<PlayRequest | null>(null);
  const activePlayRef = useRef<PlayRequest | null>(null);
  const startPlayRef = useRef<((request: PlayRequest) => void) | null>(null);

  latestFenRef.current = fen;
  searchDepthRef.current = depth;

  useEffect(() => {
    let disposed = false;
    const worker = new Worker("/stockfish/stockfish-19-lite-single.js");
    workerRef.current = worker;

    const startSearch = (positionFen: string) => {
      if (disposed || !engineReadyRef.current) return;
      const currentWorker = workerRef.current;
      if (!currentWorker) return;
      activeFenRef.current = positionFen;
      activeDepthRef.current = Math.max(1, Math.min(30, Math.round(searchDepthRef.current)));
      taskRef.current = "analysis";
      pendingFenRef.current = null;
      searchingRef.current = true;
      linesRef.current = new Map();
      setAnalysis(null);
      setStatus("analyzing");
      setError(null);
      currentWorker.postMessage("setoption name UCI_LimitStrength value false");
      currentWorker.postMessage(`setoption name MultiPV value ${MAX_VARIATIONS}`);
      currentWorker.postMessage(`position fen ${positionFen}`);
      currentWorker.postMessage(`go depth ${activeDepthRef.current}`);
    };

    const startPlaySearch = (request: PlayRequest) => {
      if (disposed || !engineReadyRef.current) return;
      const currentWorker = workerRef.current;
      if (!currentWorker) return;
      activePlayRef.current = request;
      pendingPlayRef.current = null;
      activeFenRef.current = request.fen;
      activeDepthRef.current = 12;
      taskRef.current = "play";
      searchingRef.current = true;
      linesRef.current = new Map();
      setAnalysis(null);
      setStatus("analyzing");
      setError(null);
      const elo = Math.max(1320, Math.min(3190, Math.round(request.elo)));
      currentWorker.postMessage("setoption name UCI_LimitStrength value true");
      currentWorker.postMessage(`setoption name UCI_Elo value ${elo}`);
      currentWorker.postMessage("setoption name MultiPV value 1");
      currentWorker.postMessage(`position fen ${request.fen}`);
      currentWorker.postMessage("go depth 12");
    };
    startPlayRef.current = startPlaySearch;

    worker.onmessage = (event: MessageEvent<string>) => {
      if (disposed) return;
      const line = String(event.data).trim();

      if (line === "uciok") {
        worker.postMessage("setoption name Threads value 1");
        worker.postMessage("setoption name Hash value 16");
        worker.postMessage(`setoption name MultiPV value ${MAX_VARIATIONS}`);
        worker.postMessage("isready");
        return;
      }

      if (line === "readyok") {
        engineReadyRef.current = true;
        setStatus("ready");
        if (pendingPlayRef.current) startPlaySearch(pendingPlayRef.current);
        else startSearch(latestFenRef.current);
        return;
      }

      if (taskRef.current === "analysis" && line.startsWith("info ") && activeFenRef.current === latestFenRef.current) {
        const info = parseInfo(line, activeFenRef.current);
        if (!info) return;
        const previous = linesRef.current.get(info.multipv);
        if (!previous || info.depth >= previous.depth) {
          linesRef.current.set(info.multipv, info);
          setAnalysis(makeAnalysis(activeFenRef.current, linesRef.current));
        }
        return;
      }

      if (line.startsWith("bestmove ")) {
        searchingRef.current = false;
        if (taskRef.current === "play") {
          const request = activePlayRef.current;
          activePlayRef.current = null;
          taskRef.current = "analysis";
          request?.resolve(parseBestMove(line, request.fen));
          setStatus("ready");
          return;
        }
        if (pendingPlayRef.current) {
          startPlaySearch(pendingPlayRef.current);
          return;
        }
        const requestedFen = pendingFenRef.current;
        if (requestedFen && (requestedFen !== activeFenRef.current || activeDepthRef.current !== searchDepthRef.current)) {
          startSearch(requestedFen);
        } else if (activeFenRef.current === latestFenRef.current) {
          setStatus("ready");
        }
      }
    };

    worker.onerror = () => {
      if (disposed) return;
      setError("Stockfish could not start. Check that the local WASM engine files are available.");
      setStatus("error");
      pendingPlayRef.current?.resolve(null);
      activePlayRef.current?.resolve(null);
      pendingPlayRef.current = null;
      activePlayRef.current = null;
    };

    worker.postMessage("uci");

    return () => {
      disposed = true;
      searchingRef.current = false;
      pendingPlayRef.current?.resolve(null);
      activePlayRef.current?.resolve(null);
      startPlayRef.current = null;
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
    };
  }, []);

  function requestBestMove(positionFen: string, elo: number) {
    return new Promise<UciMove | null>((resolve) => {
      if (status === "error" || !workerRef.current) {
        resolve(null);
        return;
      }
      const request = { fen: positionFen, elo, resolve };
      pendingPlayRef.current?.resolve(null);
      pendingPlayRef.current = request;
      if (!engineReadyRef.current) return;
      if (searchingRef.current) workerRef.current?.postMessage("stop");
      else startPlayRef.current?.(request);
    });
  }

  useEffect(() => {
    latestFenRef.current = fen;
    if (!engineReadyRef.current) return;
    if (taskRef.current === "play" && activeFenRef.current === fen) return;
    setAnalysis(null);
    setStatus("analyzing");
    setError(null);
    if (searchingRef.current) {
      pendingFenRef.current = fen;
      workerRef.current?.postMessage("stop");
      return;
    }
    const worker = workerRef.current;
    if (!worker) return;
    activeFenRef.current = fen;
    activeDepthRef.current = Math.max(1, Math.min(30, Math.round(depth)));
    taskRef.current = "analysis";
    searchingRef.current = true;
    pendingFenRef.current = null;
    linesRef.current = new Map();
    worker.postMessage("setoption name UCI_LimitStrength value false");
    worker.postMessage(`setoption name MultiPV value ${MAX_VARIATIONS}`);
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${activeDepthRef.current}`);
  }, [fen, depth]);

  return { status, analysis, error, requestBestMove };
}

function parseInfo(line: string, fen: string): ParsedInfo | null {
  const depthMatch = line.match(/(?:^|\s)depth\s+(\d+)/);
  const scoreMatch = line.match(/(?:^|\s)score\s+(cp|mate)\s+(-?\d+)/);
  const pvMatch = line.match(/(?:^|\s)pv\s+(.+)$/);
  if (!depthMatch || !scoreMatch || !pvMatch) return null;

  const sideToMove = fen.split(" ")[1];
  const scoreValue = Number(scoreMatch[2]) * (sideToMove === "b" ? -1 : 1);
  const score: EngineScore = scoreMatch[1] === "mate"
    ? { mate: scoreValue, perspective: "white" }
    : { cp: scoreValue, perspective: "white" };
  const rawMoves = pvMatch[1].trim().split(/\s+/).filter((move) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move));
  const moves = rawMoves.map(parseUciMove);
  const san: string[] = [];
  const replay = new Chess(fen);
  for (const move of moves) {
    try {
      san.push(replay.move({ from: move.from, to: move.to, promotion: move.promotion }).san);
    } catch {
      break;
    }
  }
  const legalMoves = moves.slice(0, san.length);
  const nodesMatch = line.match(/(?:^|\s)nodes\s+(\d+)/);
  const multipvMatch = line.match(/(?:^|\s)multipv\s+(\d+)/);
  return {
    depth: Number(depthMatch[1]),
    ...(nodesMatch ? { nodes: Number(nodesMatch[1]) } : {}),
    multipv: multipvMatch ? Number(multipvMatch[1]) : 1,
    variation: { moves: legalMoves, san, score },
  };
}

function parseUciMove(move: string): UciMove {
  const promotion = move[4] as UciMove["promotion"];
  return {
    from: move.slice(0, 2),
    to: move.slice(2, 4),
    ...(promotion ? { promotion } : {}),
  };
}

function parseBestMove(line: string, fen: string): UciMove | null {
  const token = line.split(/\s+/)[1];
  if (!token || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token)) return null;
  const move = parseUciMove(token);
  try {
    new Chess(fen).move({ from: move.from, to: move.to, promotion: move.promotion });
    return move;
  } catch {
    return null;
  }
}

function makeAnalysis(fen: string, lines: Map<number, ParsedInfo>): EngineAnalysis {
  const candidates = [...lines.values()].sort((a, b) => a.multipv - b.multipv);
  const best = candidates[0];
  return {
    id: `${fen}:${best?.depth ?? 0}`,
    fen,
    depth: best?.depth ?? 0,
    ...(best?.nodes !== undefined ? { nodes: best.nodes } : {}),
    ...(best?.variation.moves[0] ? { bestMove: best.variation.moves[0] } : {}),
    score: best?.variation.score ?? { cp: 0, perspective: "white" },
    principalVariations: candidates.map((candidate) => candidate.variation),
    completedAt: new Date().toISOString(),
  };
}
