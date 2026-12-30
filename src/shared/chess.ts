/** Shared contracts for the chess trainer frontend and backend. */

export type Color = "white" | "black";
export type ChessColor = "w" | "b";
export type PieceSymbol = "p" | "n" | "b" | "r" | "q" | "k";
export type PromotionPiece = Exclude<PieceSymbol, "p" | "k">;

export type CoachingMode =
  | "direct"
  | "socratic"
  | "silent"
  | "critical-moments"
  | "hint"
  | "retry";

export type MoveClassification =
  | "brilliant"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export type WeaknessCategory =
  | "hanging-piece"
  | "missed-tactic"
  | "calculation-error"
  | "fork"
  | "pin"
  | "skewer"
  | "discovered-attack"
  | "king-safety"
  | "pawn-structure"
  | "weak-square"
  | "piece-placement"
  | "unnecessary-pawn-move"
  | "premature-attack"
  | "poor-exchange"
  | "lost-initiative"
  | "opening-inaccuracy"
  | "poor-development"
  | "center-control"
  | "endgame-error"
  | "failed-conversion"
  | "poor-defense";

/** A UCI move. Promotion is optional and uses lowercase UCI piece letters. */
export interface UciMove {
  from: string;
  to: string;
  promotion?: PromotionPiece;
}

/** A SAN move together with its UCI form and the resulting position. */
export interface RecordedMove {
  ply: number;
  color: ChessColor;
  san: string;
  uci: UciMove;
  fenBefore: string;
  fenAfter: string;
  playedAt: string;
  comment?: string;
  analysisId?: string;
}

export type GameResult = "1-0" | "0-1" | "1/2-1/2" | "*";
export type GameEndReason =
  | "checkmate"
  | "stalemate"
  | "threefold-repetition"
  | "fifty-move-rule"
  | "insufficient-material"
  | "resignation"
  | "timeout"
  | "agreement"
  | "unknown";

export interface ChessGame {
  id: string;
  createdAt: string;
  updatedAt: string;
  initialFen: string;
  currentFen: string;
  moves: RecordedMove[];
  /** Current review position within moves; defaults to the final ply. */
  viewPly?: number;
  boardOrientation?: "white" | "black";
  result: GameResult;
  endReason?: GameEndReason;
  source: "training" | "pgn-import" | "position";
  playerColor?: ChessColor;
  opponent: "stockfish" | "human" | "analysis-only";
  opponentElo?: number;
  tags?: string[];
}

/** Engine scores are always from White's point of view. Mate supersedes cp. */
export interface EngineScore {
  cp?: number;
  mate?: number;
  perspective: "white";
}

export interface PrincipalVariation {
  /** UCI moves in order, beginning at the analyzed position. */
  moves: UciMove[];
  /** SAN rendering of moves, useful for display only. */
  san?: string[];
  score: EngineScore;
}

export interface EngineAnalysis {
  id: string;
  fen: string;
  depth: number;
  nodes?: number;
  bestMove?: UciMove;
  score: EngineScore;
  principalVariations: PrincipalVariation[];
  completedAt: string;
}

export interface MaterialBalance {
  white: Record<PieceSymbol, number>;
  black: Record<PieceSymbol, number>;
  /** White material points minus Black material points; kings are worth zero. */
  whiteAdvantage: number;
}

export interface PositionFeatures {
  sideToMove: ChessColor;
  inCheck: boolean;
  castlingRights: string;
  enPassantSquare: string | null;
  halfmoveClock: number;
  fullmoveNumber: number;
  material: MaterialBalance;
  /** Optional computed feature tags; not engine evaluations. */
  tags?: string[];
}

export interface MoveAnalysisRequest {
  gameId?: string;
  move: RecordedMove;
  fenBefore: string;
  fenAfter: string;
  history: RecordedMove[];
  before: EngineAnalysis;
  after: EngineAnalysis;
  positionBefore: PositionFeatures;
  positionAfter: PositionFeatures;
  player: {
    approximateElo: number;
    knownWeaknesses: WeaknessCategory[];
  };
  preferences: {
    coachingMode: CoachingMode;
    explanationDetail: "brief" | "standard" | "detailed";
    alternativeCount: number;
    language: string;
  };
}

export interface CoachingAlternative {
  move: UciMove;
  san: string;
  score: EngineScore;
  explanation: string;
}

export interface CoachingFeedback {
  classification: MoveClassification;
  evaluationBefore: EngineScore;
  evaluationAfter: EngineScore;
  /** White-perspective change, in centipawns when both scores have cp values. */
  evaluationChangeCp?: number;
  summary: string;
  whyItWorksOrFails: string;
  accomplishes: string[];
  weaknessesCreated: string[];
  missedOpportunities: string[];
  opponentThreats: string[];
  bestAlternative?: CoachingAlternative;
  otherAlternatives: CoachingAlternative[];
  concepts: string[];
  longTermPlan: string;
  weaknessCategories: WeaknessCategory[];
  /** Engine-backed line references; the model must not author engine scores. */
  supportingVariationIds: string[];
}

export interface WeaknessRecord {
  id: string;
  gameId: string;
  detectedAt: string;
  fen: string;
  move: UciMove;
  betterMove?: UciMove;
  evaluationLossCp?: number;
  explanation: string;
  category: WeaknessCategory;
  severity: "minor" | "moderate" | "major";
  solvedOnRetry?: boolean;
}

export interface OpeningLine {
  id: string;
  openingId: string;
  name: string;
  side: ChessColor | "either";
  /** SAN sequence, validated by replaying from the standard initial position. */
  sanMoves: string[];
  source: {
    name: string;
    url?: string;
    accessedAt?: string;
  };
  notes?: string;
}

export interface TrainingExercise {
  id: string;
  kind: "tactical" | "strategic" | "endgame" | "opening";
  fen: string;
  themeIds: string[];
  solution: UciMove[][];
  source: "curated" | "user-game";
  sourceGameId?: string;
  explanation: string;
  rating?: number;
}

export interface TrainingAttempt {
  id: string;
  exerciseId: string;
  startedAt: string;
  completedAt?: string;
  movesPlayed: UciMove[];
  hintsUsed: number;
  solved: boolean;
}

export interface TrainerSettings {
  approximateElo: number;
  opponentElo: number;
  preferredOpenings: string[];
  coachingMode: CoachingMode;
  explanationDetail: "brief" | "standard" | "detailed";
  trainingMinutesPerDay: number;
  engineDepth: number;
  alternativeCount: number;
  automaticContinuation: boolean;
  theme: "dark" | "light";
  boardTheme: string;
  pieceStyle: string;
  soundEnabled: boolean;
  coachingLanguage: string;
  /** Backend-enforced daily request cap; never contains credentials. */
  dailyApiRequestLimit: number;
}

export const DEFAULT_TRAINER_SETTINGS: TrainerSettings = {
  approximateElo: 1700,
  opponentElo: 1700,
  preferredOpenings: [],
  coachingMode: "direct",
  explanationDetail: "standard",
  trainingMinutesPerDay: 35,
  engineDepth: 14,
  alternativeCount: 3,
  automaticContinuation: false,
  theme: "dark",
  boardTheme: "classic",
  pieceStyle: "standard",
  soundEnabled: true,
  coachingLanguage: "en",
  dailyApiRequestLimit: 100,
};
