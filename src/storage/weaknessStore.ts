import type { WeaknessCategory, WeaknessRecord } from "../shared/chess";

const STORAGE_KEY = "endgame.weaknesses.v1";

export function listWeaknesses(): WeaknessRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isWeakness).sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
  } catch {
    return [];
  }
}

export function saveWeakness(record: WeaknessRecord) {
  const records = listWeaknesses();
  const existing = records.findIndex((item) => item.id === record.id);
  if (existing >= 0) records.splice(existing, 1);
  records.unshift(record);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 500)));
}

function isWeakness(value: unknown): value is WeaknessRecord {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<WeaknessRecord>;
  return typeof item.id === "string" && typeof item.gameId === "string"
    && typeof item.detectedAt === "string" && typeof item.fen === "string"
    && typeof item.explanation === "string" && typeof item.category === "string"
    && ["minor", "moderate", "major"].includes(item.severity ?? "")
    && Boolean(item.move && typeof item.move.from === "string" && typeof item.move.to === "string");
}

export function weaknessCategoryFromText(text: string, fallback: WeaknessCategory): WeaknessCategory {
  const normalized = text.toLowerCase();
  const matches: [RegExp, WeaknessCategory][] = [
    [/fork/, "fork"], [/pin(ned)?/, "pin"], [/skewer/, "skewer"], [/discovered attack/, "discovered-attack"],
    [/hanging|undefended|loose piece/, "hanging-piece"], [/king safety|king exposed|castling/, "king-safety"],
    [/pawn structure|isolated pawn|doubled pawn|passed pawn/, "pawn-structure"], [/weak square|outpost/, "weak-square"],
    [/placement|poorly placed|improve the .*piece/, "piece-placement"], [/development|developing/, "poor-development"],
    [/centre|center control/, "center-control"], [/initiative|tempo/, "lost-initiative"],
    [/endgame|rook ending|king and pawn/, "endgame-error"], [/convert|winning position/, "failed-conversion"],
    [/defend|defensive/, "poor-defense"], [/exchange|trade/, "poor-exchange"],
    [/unnecessary pawn|pawn move/, "unnecessary-pawn-move"], [/premature attack|attack too early/, "premature-attack"],
  ];
  return matches.find(([pattern]) => pattern.test(normalized))?.[1] ?? fallback;
}
