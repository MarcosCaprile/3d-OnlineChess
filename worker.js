import { api } from "./api.js";
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api") return api(req, env.DB);
    const asset = ASSETS[path];
    if (!asset) return new Response("Nicht gefunden", { status: 404 });
    const [type, data] = asset;
    return new Response(
      path === "/font.woff2" || path === "/stockfish.wasm"
        ? Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
        : data,
      {
        headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff" },
      },
    );
  },
};
