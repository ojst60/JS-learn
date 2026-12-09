// README §21: attacks against a small Express 4 app, and what stops each one.
import express from "express";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import http from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { start, raw } from "./lib/http.mjs";

const out = (...a) => console.log(...a);

out("--- §21.1 size limits ---");
{
  const app = express();
  app.use(express.json({ limit: "100kb" }));
  app.post("/api", (req, res) => res.json({ keys: Object.keys(req.body).length }));
  app.use((err, req, res, next) => res.status(err.status ?? 500).json({ type: err.type, message: err.message }));
  const s = await start(app);
  const big = await fetch(`${s.base}/api`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ blob: "x".repeat(150_000) }) });
  out(`  150 KB JSON body, limit 100kb → ${big.status} ${await big.text()}`);
  const header = await raw(s.port, `GET /api HTTP/1.1\r\nHost: localhost\r\nX-Big: ${"a".repeat(20_000)}\r\n\r\n`);
  out(`  a 20 KB request header (Node's default limit is 16 KB) → ${header.split("\r\n")[0]}`);
  await s.close();
}

out("\n--- §21.2 header injection ---");
{
  const app = express();
  app.get("/lang", (req, res) => {
    try { res.setHeader("Content-Language", req.query.lang); res.end("ok"); }
    catch (e) { res.status(400).end(`${e.code}: ${e.message}`); }
  });
  const s = await start(app);
  const r = await fetch(`${s.base}/lang?lang=${encodeURIComponent("en\r\nSet-Cookie: admin=1")}`);
  out(`  ?lang=en%0D%0ASet-Cookie:%20admin=1 → ${r.status} ${await r.text()}; Set-Cookie on the response: ${r.headers.get("set-cookie") ?? "none"}`);
  await s.close();
}

out("\n--- §21.3 JSON Web Tokens ---");
{
  const secret = "test-secret";
  const good = jwt.sign({ sub: "ada", role: "customer" }, secret, { expiresIn: "1h" });
  const [h, p] = good.split(".");
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const decoded = JSON.parse(Buffer.from(p, "base64url").toString());
  out(`  anyone can read the payload without the secret: ${JSON.stringify({ sub: decoded.sub, role: decoded.role })} (base64url, not encryption)`);
  const attempts = [
    ["valid token", good],
    ["payload edited to role=admin, old signature", `${h}.${b64({ ...decoded, role: "admin" })}.${good.split(".")[2]}`],
    ['alg "none" with no signature', `${b64({ alg: "none", typ: "JWT" })}.${b64({ ...decoded, role: "admin" })}.`],
    ["signed with a different secret", jwt.sign({ sub: "ada" }, "attacker-secret")],
    ["expired 10 s ago", jwt.sign({ sub: "ada", exp: Math.floor(Date.now() / 1000) - 10 }, secret)],
  ];
  for (const [label, token] of attempts) {
    let result;
    try { result = `accepted, role ${jwt.verify(token, secret, { algorithms: ["HS256"] }).role ?? "-"}`; } catch (e) { result = `rejected: ${e.name}: ${e.message}`; }
    out(`  ${label.padEnd(44)} → ${result}`);
  }
  const lenient = jwt.verify(attempts[4][1], secret, { algorithms: ["HS256"], clockTolerance: 30 });
  out(`  expired 10 s ago, clockTolerance: 30 → accepted (sub ${lenient.sub}): tolerance absorbs clock skew between servers`);
}

out("\n--- §21.4 open redirects ---");
{
  const allowed = new Set(["/account", "/cart"]);
  const ORIGIN = "https://shop.example";                                // your own origin
  const app = express();
  app.get("/naive-login", (req, res) => res.redirect(req.query.next ?? "/"));
  app.get("/prefix-check-login", (req, res) => {                        // a common "fix" that is not enough
    const next = String(req.query.next ?? "/");
    const target = next.startsWith("/") && !next.startsWith("//") && allowed.has(new URL(next, "http://x").pathname) ? next : "/";
    res.redirect(target);
  });
  app.get("/safe-login", (req, res) => {                                // resolve once, check, redirect to what you checked
    const u = new URL(String(req.query.next ?? "/"), ORIGIN);
    res.redirect(u.origin === ORIGIN && allowed.has(u.pathname) ? u.pathname + u.search : "/");
  });
  const s = await start(app);
  for (const route of ["naive-login", "prefix-check-login", "safe-login"]) {
    for (const next of ["/account", "https://evil.example/phish", "//evil.example", "/\\evil.example/account"]) {
      const r = await fetch(`${s.base}/${route}?next=${encodeURIComponent(next)}`, { redirect: "manual" });
      const location = r.headers.get("location");
      const lands = new URL(location, `${ORIGIN}/login`);                // how a browser resolves the Location header
      out(`  /${route.padEnd(18)} next=${next.padEnd(28)} → Location: ${location.padEnd(28)} browser lands on ${lands.origin === ORIGIN ? "our site" : lands.origin}`);
    }
  }
  await s.close();
}

out("\n--- §21.5 prototype pollution through a JSON body ---");
{
  const app = express();
  app.use(express.json());
  app.post("/prefs", (req, res) => {
    const safe = structuredClone(req.body);                            // checked FIRST, before anything pollutes Object.prototype
    const safeIsAdmin = safe.isAdmin === true;                          // read now: later pollution would leak in via the prototype chain
    const prefs = Object.assign({}, req.body);                          // copies an OWN "__proto__" key with [[Set]] → sets the prototype
    const deep = (target, src) => { for (const k in src) { if (typeof src[k] === "object" && src[k]) { target[k] ??= {}; deep(target[k], src[k]); } else target[k] = src[k]; } return target; };
    const before = ({}).isAdmin === true;
    deep({}, req.body);                                                 // a naive deep merge, like old lodash.merge
    res.json({
      bodyHasOwnProtoKey: Object.hasOwn(req.body, "__proto__"),
      objectAssignResultIsAdmin: prefs.isAdmin === true,
      everyObjectIsAdminAfterDeepMerge: ({}).isAdmin === true,
      structuredCloneIsAdmin: safeIsAdmin,
      structuredCloneKeptAnOwnProtoKey: Object.hasOwn(safe, "__proto__"),
      plainObjectsAdminBeforeDeepMerge: before,
    });
    delete Object.prototype.isAdmin;                                    // clean up the global damage
  });
  const s = await start(app);
  const r = await fetch(`${s.base}/prefs`, { method: "POST", headers: { "content-type": "application/json" }, body: '{"theme":"dark","__proto__":{"isAdmin":true}}' });
  out(`  POST {"theme":"dark","__proto__":{"isAdmin":true}} → ${await r.text()}`);
  await s.close();
}

out("\n--- §21.6 what helmet 8 sets by default ---");
{
  const app = express();
  app.use(helmet());
  app.get("/", (req, res) => res.send("ok"));
  const s = await start(app);
  const r = await fetch(s.base);
  const names = ["content-security-policy", "cross-origin-opener-policy", "cross-origin-resource-policy", "origin-agent-cluster", "referrer-policy", "strict-transport-security", "x-content-type-options", "x-dns-prefetch-control", "x-download-options", "x-frame-options", "x-permitted-cross-domain-policies", "x-xss-protection", "x-powered-by"];
  for (const n of names) out(`  ${n.padEnd(34)} ${r.headers.get(n) ?? "(not set)"}`);
  await s.close();
}

out("\n--- §21.7 a CSP nonce for the server-rendered state script (real Chromium) ---");
{
  const policies = {
    "'self' + nonce": (nonce) => ["'self'", `'nonce-${nonce}'`],
    "nonce only + 'strict-dynamic'": (nonce) => [`'nonce-${nonce}'`, "'strict-dynamic'"],
  };
  let policyName = "";
  const app = express();
  app.use((req, res, next) => { res.locals.nonce = randomBytes(16).toString("base64"); next(); });
  app.use((req, res, next) => helmet({ contentSecurityPolicy: { directives: { scriptSrc: policies[policyName](res.locals.nonce), objectSrc: ["'none'"], baseUri: ["'none'"] } } })(req, res, next));
  app.get("/gadget.js", (req, res) => res.type("js").send("window.ran.push('same-origin <script src>')")); // e.g. an old file or a JSONP endpoint
  app.get("/", (req, res) => res.send(`<script nonce="${res.locals.nonce}">window.ran = ['state script']</script>` +
    `<script>window.ran.push('injected inline')</script><script src="/gadget.js"></script>`));   // the last two: "injected" markup
  const s = await start(app);
  const pw = new URL("../../25-e2e-playwright/node_modules/@playwright/test/package.json", import.meta.url);
  if (!existsSync(pw)) out("  (skipped: needs Chromium from topic 25: npm install and npx playwright install chromium there)");
  else {
    const { chromium } = createRequire(pw)("@playwright/test");
    const browser = await chromium.launch();
    try {
      for (const name of Object.keys(policies)) {
        policyName = name;
        const page = await browser.newPage();
        await page.goto(s.base);
        const csp = (await (await fetch(s.base)).headers.get("content-security-policy")).split(";").find((d) => d.startsWith("script-src"));
        out(`  ${name.padEnd(30)} ${csp.replace(/nonce-[^']+/, "nonce-…")}`);
        out(`  ${" ".repeat(30)} scripts that ran: ${JSON.stringify(await page.evaluate(() => window.ran))}`);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
  await s.close();
}

out("\n--- §21.8 slow clients: headersTimeout and requestTimeout ---");
{
  const server = http.createServer({ headersTimeout: 1000, requestTimeout: 1000, connectionsCheckingInterval: 200 }, (req, res) => res.end("ok"));
  await new Promise((r) => server.listen(0, r));
  const t0 = performance.now();
  const reply = await raw(server.address().port, "GET / HTTP/1.1\r\nHost: localhost\r\nX-Slow: ", { quietMs: 3000 });   // never finishes the headers
  out(`  headers never completed, headersTimeout 1000 ms → after ${Math.round(performance.now() - t0)} ms: ${reply.split("\r\n")[0] || "(connection closed)"}`);
  out("  the default headersTimeout is 60 s and connections are checked every 30 s (connectionsCheckingInterval): lower both behind the edge");
  server.close();
}
