import { Chess } from "chess.js";

export interface TacticalExercise {
  id: string;
  title: string;
  theme: string;
  setup: string[];
  solutionSan: string;
  explanation: string;
}

export const tacticalExercises: TacticalExercise[] = [
  {
    id: "back-rank-queen-mate",
    title: "Find the forcing move",
    theme: "King attack · mate in one",
    setup: ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6"],
    solutionSan: "Qxf7#",
    explanation: "The queen captures on f7 with checkmate. The bishop on c4 protects the queen, and Black's own pieces block the king's escape squares.",
  },
];

export function tacticalPosition(exercise: TacticalExercise) {
  const game = new Chess();
  exercise.setup.forEach((san) => game.move(san));
  const solution = new Chess(game.fen());
  solution.move(exercise.solutionSan);
  if (!solution.isCheckmate()) throw new Error("Tactical exercise " + exercise.id + " does not end in checkmate.");
  return game;
}

for (const exercise of tacticalExercises) tacticalPosition(exercise);
