export type TrainingKind = "opening" | "tactical" | "strategic" | "endgame";

export interface TrainingAttempt {
  id: string;
  kind: TrainingKind;
  lessonId: string;
  completedAt: string;
  success: boolean;
}

const STORAGE_KEY = "endgame.training-attempts.v1";

export function listTrainingAttempts(): TrainingAttempt[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is TrainingAttempt => Boolean(item && typeof item === "object"
      && typeof item.id === "string" && typeof item.lessonId === "string"
      && typeof item.completedAt === "string" && typeof item.success === "boolean"
      && ["opening", "tactical", "strategic", "endgame"].includes(item.kind)));
  } catch {
    return [];
  }
}

export function recordTrainingAttempt(kind: TrainingKind, lessonId: string, success: boolean) {
  const attempts = listTrainingAttempts();
  attempts.unshift({ id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()), kind, lessonId, completedAt: new Date().toISOString(), success });
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(attempts.slice(0, 1000)));
}
