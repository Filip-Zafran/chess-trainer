import { Chess } from "chess.js";

export interface OpeningLesson {
  id: string;
  name: string;
  side: "w" | "b";
  sanMoves: string[];
  purpose: string;
  plan: string;
}

export const openingLessons: OpeningLesson[] = [
  {
    id: "italian-game",
    name: "Italian Game · Giuoco Piano",
    side: "w",
    sanMoves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4", "exd4", "cxd4", "Bb4+"],
    purpose: "Develop quickly while aiming the bishop at f7 and contesting the centre.",
    plan: "Complete development, castle, and use the central space created by d4.",
  },
  {
    id: "london-system",
    name: "London System · ...d5 and ...Nf6",
    side: "w",
    sanMoves: ["d4", "d5", "Bf4", "Nf6", "e3", "e6", "Nf3", "Bd6", "Bg3", "O-O", "Bd3", "c5"],
    purpose: "Build a stable setup with the dark-squared bishop outside the pawn chain.",
    plan: "Develop calmly, castle, and prepare a well-supported e4 break when the position allows.",
  },
  {
    id: "sicilian-open",
    name: "Sicilian Defence · Open Sicilian",
    side: "b",
    sanMoves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"],
    purpose: "Fight for the centre asymmetrically and create active counterplay on the queenside.",
    plan: "Develop with tempo, watch the e4 pawn, and seek ...e5 or ...d5 when preparation permits.",
  },
];

for (const lesson of openingLessons) {
  const game = new Chess();
  for (const san of lesson.sanMoves) {
    try {
      game.move(san);
    } catch {
      throw new Error(`Invalid opening lesson ${lesson.id}: ${san}`);
    }
  }
}
