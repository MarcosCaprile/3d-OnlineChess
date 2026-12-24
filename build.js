import { build } from "esbuild";
import { mkdirSync, cpSync, readFileSync, existsSync } from "node:fs";
mkdirSync("dist/.openai", { recursive: true });
cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
cpSync("drizzle", "dist/drizzle", { recursive: true });
const modelAssets = {};
const arenaBackdrops = {};
const base = process.env.ROCHADE_MODEL_BASE?.replace(/\/$/, "") || "/models";
for (const theme of ["court", "modern", "elements", "forest"]) {
  if (existsSync("assets/models/" + theme + "/horizon.jpg"))
    arenaBackdrops[theme] = base + "/" + theme + "/horizon.jpg";
  const keys = [
    "arena",
    ...[..."wb"].flatMap((side) =>
      [..."pnbrqk"].map((type) => side + "-" + type),
    ),
  ];
  for (const name of keys) {
    const key = theme + "/" + name;
    if (existsSync("assets/models/" + key + ".glb"))
      modelAssets[key] = base + "/" + key + ".glb";
  }
}
const bundle = await build({
  entryPoints: ["app.js"],
  bundle: true,
  format: "esm",
  minify: true,
  write: false,
  define: {
    ROCHADE_MODEL_ASSETS: JSON.stringify(modelAssets),
    ROCHADE_ARENA_BACKDROPS: JSON.stringify(arenaBackdrops),
  },
});
const assets = {
  "/stockfish.wasm.js": [
    "text/javascript",
    readFileSync("node_modules/stockfish.js/stockfish.wasm.js", "utf8"),
  ],
  "/stockfish.wasm": [
    "application/wasm",
    readFileSync("node_modules/stockfish.js/stockfish.wasm", "base64"),
  ],
  "/stockfish-license": [
    "text/plain",
    readFileSync("node_modules/stockfish.js/Copying.txt", "utf8"),
  ],
  "/": ["text/html; charset=utf-8", readFileSync("index.html", "utf8")],
  "/app.js": ["text/javascript", bundle.outputFiles[0].text],
  "/style.css": ["text/css", readFileSync("style.css", "utf8")],
  "/font.woff2": [
    "font/woff2",
    readFileSync(
      "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
      "base64",
    ),
  ],
};
await build({
  entryPoints: ["worker.js"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
  minify: true,
  define: { ASSETS: JSON.stringify(assets) },
});
