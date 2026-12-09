// =====================================================================
// 26. NODE SERVERS — runner
// Run:  node 26-node-servers-express-ssr/index.js
// 1) build the SSR bundles  2) run the test suite  3) boot the server in-process and show real responses
// 4–13) the expert labs in deep/ (README §18–§26); SKIP_BENCH=1 skips the load test
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "express"))) {
  console.log(`Dependencies are not installed yet. Run:\n\n    cd ${here}\n    npm install\n\nthen run this file again.`);
  process.exit(1);
}

function run(label, args) {
  console.log(`\n${"#".repeat(70)}\n# ${label}\n# node ${args.join(" ")}\n${"#".repeat(70)}`);
  const res = spawnSync(process.execPath, args, { cwd: here, encoding: "utf8" });
  process.stdout.write(res.stdout);
  process.stderr.write(res.stderr);
  console.log(`→ exit ${res.status} ${res.status === 0 ? "(ok)" : "(FAILED)"}`);
  if (res.status !== 0) process.exitCode = 1;
  return res.status === 0;
}

if (run("1. Build the React SSR bundles with esbuild", ["build.js"])) {
  run("2. Test suite (node:test + fetch on an ephemeral port)", ["--test", "tests/*.test.js"]);   // a glob, never a bare folder (topic 19 §2.1)

  console.log(`\n${"#".repeat(70)}\n# 3. Boot the app in-process and look at real responses\n${"#".repeat(70)}`);
  const { createApp } = await import("./src/app.js");
  const { App } = createRequire(import.meta.url)("./dist/App.cjs");
  const app = createApp({ App, log: { info: e => console.log("  log:", JSON.stringify(e)), error: e => console.log("  log(error):", e.message) } });
  const server = app.listen(0);
  await new Promise(r => server.once("listening", r));
  const base = `http://localhost:${server.address().port}`;

  const show = async (path, init) => {
    const res = await fetch(base + path, init);
    const text = await res.text();
    console.log(`\n  ${init?.method ?? "GET"} ${path} → ${res.status} ${res.headers.get("x-cache") ? `(X-Cache: ${res.headers.get("x-cache")})` : ""}`);
    console.log("  " + text.slice(0, 220).replace(/\n\s*/g, " ") + (text.length > 220 ? "…" : ""));
    return res;
  };
  await show("/healthz");
  await show("/api/todos");
  await show("/api/expensive");
  await show("/api/expensive");
  await show("/api/nope");
  await show("/api/boom");
  await show("/");
  await show("/legacy?q=%3Cb%3Ehi%3C%2Fb%3E");
  server.close();

  // Expert layer (README §18–§26)
  run("4. Request internals: raw HTTP, server defaults, layer stack, mounting (§18)", ["deep/internals.mjs"]);
  run("5. Express 4 vs Express 5 side by side (§19)", ["deep/express5.mjs"]);
  run("6. Middleware order and error-handling pitfalls (§20)", ["deep/middleware-pitfalls.mjs"]);
  run("7. Security: limits, header injection, JWT, redirects, pollution, helmet, CSP, slow clients (§21)", ["deep/security.mjs"]);
  if (process.env.SKIP_BENCH) console.log("\n(step 8 skipped: SKIP_BENCH is set)");
  else run("8. Performance under load: keep-alive, blocking vs worker threads, compression (§22; about 15 s)", ["deep/performance.mjs"]);
  run("9. Streaming: TTFB, client disconnects, backpressure (§23)", ["deep/streaming.mjs"]);
  run("10. Graceful shutdown, observed from outside, and the fixed server.js (§24)", ["deep/shutdown.mjs"]);
  run("11. server.js: SIGTERM with a keep-alive request in flight (§24)", ["deep/shutdown-entry.mjs"]);
  run("12. HTTP caching and the cache stampede (§25)", ["deep/caching.mjs"]);
  run("13. Observability: AsyncLocalStorage, diagnostics_channel, Server-Timing (§26)", ["deep/observability.mjs"]);
  console.log(`\nRun it for real:  cd ${here} && npm run serve   (then open http://localhost:3000)`);
}
