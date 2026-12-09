// Serves a build output folder. Run: node serve.js [dist/production|dist/development|dist/esbuild]
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, process.argv[2] ?? "dist/production");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".map": "application/json" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const file = path.normalize(path.join(root, url.pathname === "/" ? "index.html" : url.pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);                       // read first, then headers (topic 25 lesson)
    res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream", "Cache-Control": /\.[0-9a-f]{8}\./.test(file) ? "public, max-age=31536000, immutable" : "no-cache" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("not found");
  }
}).listen(Number(process.env.PORT) || 0, function () {
  console.log(`serving ${path.relative(here, root)} at http://localhost:${this.address().port}/  (hashed files get immutable caching)`);
});
