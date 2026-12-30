import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const projectRoot = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const packageRoot = join(projectRoot, "node_modules", "stockfish", "bin");
const publicEngineDir = join(projectRoot, "public", "stockfish");
const engineFiles = [
  "stockfish-19-lite-single.js",
  "stockfish-19-lite-single.wasm",
];

await mkdir(publicEngineDir, { recursive: true });
await Promise.all(
  engineFiles.map((file) => copyFile(join(packageRoot, file), join(publicEngineDir, file))),
);
console.log("Prepared local Stockfish WASM assets.");
