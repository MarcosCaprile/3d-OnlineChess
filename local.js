import { createServer } from "node:http";
import { database } from "./database.js";
import "./build.js";
const { default: worker } = await import("./dist/server/index.js");
const DB = database("local.sqlite");
createServer(async (req, res) => {
  try {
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
    res.writeHead(500);
    res.end();
  }
}).listen(
  Number(process.argv[process.argv.indexOf("--port") + 1]) ||
    Number(process.env.PORT) ||
    3000,
  "0.0.0.0",
);
