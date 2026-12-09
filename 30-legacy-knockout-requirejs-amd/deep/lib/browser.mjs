// Real-browser helpers for the labs that need Chromium (README §13.2, §15.3, §17).
// Chromium comes from topic 25's Playwright install, so this folder does not download a second browser.
// If it is missing, the labs print a note and skip their browser part instead of failing.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { topicDir } from "./ko-env.mjs";

const playwrightPackage = join(topicDir, "..", "25-e2e-playwright", "package.json");

export async function launchChromium() {
  if (!existsSync(join(topicDir, "..", "25-e2e-playwright", "node_modules", "@playwright", "test"))) return null;
  const { chromium } = createRequire(playwrightPackage)("@playwright/test");
  try {
    return await chromium.launch();
  } catch (error) {
    console.log(`  (Chromium could not start: ${error.message.split("\n")[0]})`);
    return null;
  }
}

// Run fn(browser) and always close the browser (an open browser keeps the process alive).
export async function withChromium(fn) {
  const browser = await launchChromium();
  if (!browser) {
    console.log("  (skipped: Chromium from topic 25 is not installed; run npm install and npx playwright install there)");
    return null;
  }
  try {
    return await fn(browser);
  } finally {
    await browser.close();
  }
}

const TYPES = { ".js": "text/javascript", ".html": "text/html", ".json": "application/json", ".css": "text/css" };

// A tiny static server on an ephemeral port. `routes` maps a URL path to
//   { file } or { body, type }, plus optional { delay, status, failFirst, headers }.
// `mounts` maps a URL prefix to a folder. Every request is logged with its start time.
export async function startStaticServer({ routes = {}, mounts = {}, delay = 0 } = {}) {
  const log = [];
  const hits = new Map();
  const t0 = performance.now();
  const server = createServer((req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    const count = (hits.get(path) ?? 0) + 1;
    hits.set(path, count);
    const entry = { path, start: performance.now() - t0, status: 200 };
    log.push(entry);
    let route = routes[path];
    if (!route) {
      const prefix = Object.keys(mounts).find((p) => path.startsWith(p));
      if (prefix) {
        const file = join(mounts[prefix], path.slice(prefix.length));
        if (existsSync(file)) route = { file };
      }
    }
    const wait = route?.delay ?? delay;
    setTimeout(() => {
      if (!route || (route.failFirst && count <= route.failFirst)) {
        entry.status = route ? 500 : 404;
        res.writeHead(entry.status, { "content-type": "text/plain" }).end(route ? "flaky" : "not found");
        return;
      }
      const body = route.file ? readFileSync(route.file) : route.body;
      const type = route.type ?? TYPES[extname(route.file ?? path)] ?? "text/plain";
      res.writeHead(route.status ?? 200, { "content-type": type, "cache-control": "no-store", ...route.headers }).end(body);
    }, wait);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    url,
    log,
    reset() { log.length = 0; hits.clear(); },
    close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }),
  };
}
