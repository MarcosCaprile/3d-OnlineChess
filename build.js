import { build } from "esbuild";
import { mkdirSync, cpSync, readFileSync } from "node:fs";
mkdirSync("dist/.openai", { recursive: true });
cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
cpSync("drizzle", "dist/drizzle", { recursive: true });
const bundle = await build({
  entryPoints: ["app.js"],
  bundle: true,
  format: "esm",
  minify: true,
  write: false,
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
