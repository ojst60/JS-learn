import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".map": "application/json" };
const received = [];

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/collect" && req.method === "POST") {           // the analytics collector
    let body = "";
    for await (const chunk of req) body += chunk;
    try { received.push(...JSON.parse(body).events); } catch { /* ignore */ }
    console.log(`collector received batch; total events: ${received.length}`);
    res.writeHead(204); return res.end();
  }
  const file = path.normalize(path.join(root, url.pathname === "/" ? "index.html" : url.pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end("not found"); }
}).listen(Number(process.env.PORT) || 0, function () {
  console.log(`Analytics demo: http://localhost:${this.address().port}/`);
});
