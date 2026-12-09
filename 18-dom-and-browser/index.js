"use strict";
// =====================================================================
// 18. DOM AND BROWSER — static server
// Run:  node 18-dom-and-browser/index.js
// Then open the printed URL in a browser. Serves this folder over HTTP so
// fetch("./data.json") works (file:// pages cannot fetch local files).
//
// The DOM examples themselves are in app.js (loaded by index.html) and
// exercises.js (loaded by exercises.html). They only run in a browser.
// =====================================================================

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const root = __dirname;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let file = path.normalize(path.join(root, url.pathname === "/" ? "index.html" : url.pathname));
  // No path traversal: the URL parser already collapses "..", and this guards the rest
  // (root + sep so that "/root-evil/x" can't pass a bare startsWith(root) check).
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end("forbidden"); }
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
    res.end(data);
    console.log(`200 ${url.pathname}`);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("not found");
    console.log(`404 ${url.pathname}`);
  }
});

const port = Number(process.env.PORT) || 0;
server.listen(port, () => {
  const { port: p } = server.address();
  console.log(`Serving ${root}`);
  console.log(`  Demo:      http://localhost:${p}/index.html`);
  console.log(`  Exercises: http://localhost:${p}/exercises.html`);
  console.log("Press Ctrl+C to stop.");
});
