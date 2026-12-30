import type { ChessGame } from "../shared/chess";

const STORAGE_KEY = "endgame.chess-games.v1";

export function listSavedGames(): ChessGame[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isChessGame)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export function saveGame(game: ChessGame): void {
  const games = listSavedGames();
  const existingIndex = games.findIndex((saved) => saved.id === game.id);
  if (existingIndex >= 0) games.splice(existingIndex, 1);
  games.unshift(game);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
}

export function deleteSavedGame(id: string): void {
  const games = listSavedGames().filter((game) => game.id !== id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
}

function isChessGame(value: unknown): value is ChessGame {
  if (!value || typeof value !== "object") return false;
  const game = value as Partial<ChessGame>;
  return typeof game.id === "string"
    && typeof game.createdAt === "string"
    && typeof game.updatedAt === "string"
    && typeof game.initialFen === "string"
    && typeof game.currentFen === "string"
    && Array.isArray(game.moves)
    && (game.result === "1-0" || game.result === "0-1" || game.result === "1/2-1/2" || game.result === "*")
    && (game.opponent === "stockfish" || game.opponent === "human" || game.opponent === "analysis-only");
}
