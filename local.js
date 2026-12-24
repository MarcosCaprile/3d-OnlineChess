import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { database } from "./database.js";
import "./build.js";
const { default: worker } = await import("./dist/server/index.js");
const DB = database("local.sqlite");
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (
      (req.method === "GET" || req.method === "HEAD") &&
      /^\/models\/(court|modern|elements|forest)\/(?:(?:arena|[wb]-[pnbrqk])\.glb|horizon\.jpg)$/.test(
        path,
      )
    ) {
      const file = new URL("./assets" + path, import.meta.url);
      const info = await stat(file).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
      if (!info?.isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": path.endsWith(".jpg")
          ? "image/jpeg"
          : "model/gltf-binary",
        "Content-Length": info.size,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      if (req.method === "HEAD") res.end();
      else await pipeline(createReadStream(file), res);
      return;
    }
    const r = await worker.fetch(
      new Request("http://localhost" + req.url, {
        headers: req.headers,
        method: req.method,
        body: req.method === "POST" ? req : undefined,
        duplex: "half",
      }),
      { DB },
    );
    const headers = Object.fromEntries(r.headers);
    if (headers["set-cookie"])
      headers["set-cookie"] = headers["set-cookie"].replace("; Secure", "");
    res.writeHead(r.status, headers);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500).end();
  }
}).listen(
  Number(process.argv[process.argv.indexOf("--port") + 1]) ||
    Number(process.env.PORT) ||
    3000,
  "0.0.0.0",
);
