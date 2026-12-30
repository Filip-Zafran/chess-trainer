# Endgame · Personal Chess Coach

A local chess training app built with React, TypeScript, Vite, chess.js, react-chessboard, and a Stockfish WebAssembly worker. Game and training data are stored in browser local storage.

## What is implemented

- Play against local Stockfish with legal move handling, adjustable engine strength, evaluation, move navigation, FEN loading, and PGN import/export.
- Local game autosave, replay, resume, and delete.
- Engine-backed move-loss classifications and legal candidate lines. GPT can add structured explanations through the local Node backend.
- Starter opening, tactics, strategic, and endgame training screens.
- PGN position review with Stockfish analysis of the selected position.
- Weakness records, progress counters, daily plan, theme, and local preferences.

Accuracy, centipawn loss across a complete imported game, and skill ratings are not estimated where paired engine data is unavailable. The starter opening and tactical libraries are intentionally small. Spaced repetition, multiple-PGN import, reports with per-move accuracy, tablebases, and full GPT coaching modes remain future work.

## Requirements

- Ubuntu with Node.js 20 or newer and npm.
- Internet access for the initial npm dependency install and Stockfish package retrieval.
- An OpenAI API key only if GPT explanations are wanted. Core board, Stockfish, and local training features work without one.

## Install and start

From the project directory:

```bash
npm install
npm run dev
```

Vite runs the frontend at the local address it prints. Stockfish assets are prepared automatically before development and production builds.

To enable GPT coaching, open a second terminal:

```bash
cp .env.example .env
nano .env
set -a
source .env
set +a
npm run server
```

Enter the key as `OPENAI_API_KEY=...` in `.env`. The backend listens on 127.0.0.1:4174; Vite proxies `/api` requests to it. The key is read only by the backend and is never included in the frontend bundle. You can also set `OPENAI_MODEL` and `COACH_PORT` in the same file.

## Build and checks

```bash
npm run build
npm test
```

## Data

Games, preferences, training attempts, and engine-flagged weakness records stay in this browser profile. Clearing browser site data removes them. There is no account, cloud database, or paid hosting requirement.

## Project layout

- `src/components`: application pages and training workflows
- `src/hooks/useStockfish.ts`: local engine worker and UCI parsing
- `src/data`: validated starter lesson positions and lines
- `src/shared/chess.ts`: chess and analysis contracts
- `src/storage`: local persistence
- `server/index.mjs`: local OpenAI proxy
- `server/validation.mjs`: local origin and payload validation
- `scripts/prepare-stockfish.mjs`: copies package engine assets into Vite public assets
