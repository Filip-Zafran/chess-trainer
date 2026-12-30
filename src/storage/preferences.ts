export type CoachingMode = "direct" | "socratic" | "silent" | "critical-moments" | "hint" | "retry";

export interface TrainerPreferences {
  approximateElo: number;
  coachingMode: CoachingMode;
  explanationDetail: "brief" | "standard" | "detailed";
  trainingMinutes: number;
  analysisDepth: number;
  alternativeCount: number;
  automaticContinuation: boolean;
  language: string;
}

export const DEFAULT_PREFERENCES: TrainerPreferences = {
  approximateElo: 1700,
  coachingMode: "direct",
  explanationDetail: "standard",
  trainingMinutes: 45,
  analysisDepth: 14,
  alternativeCount: 3,
  automaticContinuation: false,
  language: "English",
};

const STORAGE_KEY = "endgame.preferences.v1";

export function readPreferences(): TrainerPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const saved = JSON.parse(raw) as Partial<TrainerPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...saved,
      approximateElo: clamp(saved.approximateElo, 800, 2800, DEFAULT_PREFERENCES.approximateElo),
      trainingMinutes: clamp(saved.trainingMinutes, 10, 180, DEFAULT_PREFERENCES.trainingMinutes),
      analysisDepth: clamp(saved.analysisDepth, 8, 24, DEFAULT_PREFERENCES.analysisDepth),
      alternativeCount: clamp(saved.alternativeCount, 1, 3, DEFAULT_PREFERENCES.alternativeCount),
      coachingMode: isCoachingMode(saved.coachingMode) ? saved.coachingMode : DEFAULT_PREFERENCES.coachingMode,
      explanationDetail: saved.explanationDetail === "brief" || saved.explanationDetail === "detailed" ? saved.explanationDetail : "standard",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writePreferences(preferences: TrainerPreferences): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function isCoachingMode(value: unknown): value is CoachingMode {
  return value === "direct" || value === "socratic" || value === "silent" || value === "critical-moments" || value === "hint" || value === "retry";
}
