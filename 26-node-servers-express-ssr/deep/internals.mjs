// README §18: what a request really is: the raw HTTP exchange, Node's server defaults, Express's layer stack,
// how mounting rewrites req.url, and next("route").
import express from "express";
import http from "node:http";
import { start, raw } from "./lib/http.mjs";

const out = (...a) => console.log(...a);

out("--- §18.1 the raw exchange ---");
{
  const app = express();
  app.get("/small", (req, res) => res.json({ ok: true }));
  app.get("/stream", (req, res) => { res.write("part 1\n"); setTimeout(() => res.end("part 2\n"), 20); });
  const { port, close } = await start(app);
  const small = await raw(port, "GET /small HTTP/1.1\r\nHost: localhost\r\n\r\n");
  out(small.split("\r\n").map((l) => `  ${l}`).join("\n"));
  const streamed = await raw(port, "GET /stream HTTP/1.1\r\nHost: localhost\r\n\r\n");
  out(`  --- a response written in two parts (res.write then res.end):`);
  out(streamed.split("\r\n").filter((l) => /Transfer-Encoding|Content-Length|^[0-9a-f]+$|^part|^0$/.test(l)).map((l) => `  ${JSON.stringify(l)}`).join("\n"));
  const pipelined = await raw(port, "GET /small HTTP/1.1\r\nHost: localhost\r\n\r\nGET /small HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n");
  out(`  two requests on ONE TCP connection (keep-alive, pipelined): ${pipelined.match(/HTTP\/1\.1 200 OK/g).length} responses; the second says ${pipelined.match(/Connection: (\w+)/g).at(-1)}`);
  await close();
}

out("\n--- §18.2 Node's server defaults (http.createServer in Node " + process.versions.node + ") ---");
{
  const s = http.createServer();
  out(`  headersTimeout ${s.headersTimeout} ms · requestTimeout ${s.requestTimeout} ms · keepAliveTimeout ${s.keepAliveTimeout} ms · socket timeout ${s.timeout} (0 = none) · maxRequestsPerSocket ${s.maxRequestsPerSocket} (0 = unlimited) · http.maxHeaderSize ${http.maxHeaderSize} bytes`);
}

out("\n--- §18.3 Express's layer stack ---");
{
  const app = express();
  app.use(express.json());
  app.use(function requestId(req, res, next) { next(); });
  const router = express.Router();
  router.get("/:id", function getTodo(req, res) { res.end(); });
  app.use("/api/todos", router);
  app.get("/healthz", function health(req, res) { res.end(); });
  app.use(function notFound(req, res) { res.status(404).end(); });
  app.use(function errorHandler(err, req, res, next) { res.status(500).end(); });
  app.lazyrouter?.();
  const stack = app._router.stack.map((layer) => `${layer.name}${layer.route ? ` [${Object.keys(layer.route.methods).join(",").toUpperCase()} ${layer.route.path}]` : ""}${layer.handle.length === 4 ? " (4 params: error middleware)" : ""}`);
  out(`  app._router.stack (Express 4): ${stack.join(" → ")}`);
  let visited = 0;
  const counting = express();
  for (let i = 0; i < 200; i++) counting.get(`/route-${i}`, (req, res) => res.end());
  counting.use(function probe(req, res, next) { visited = req.app._router.stack.findIndex((l) => l.handle === probe); next(); });
  counting.use((req, res) => res.status(404).end());
  const c = await start(counting);
  await fetch(`${c.base}/no-such-route`);
  out(`  a request for an unknown path in an app with 200 routes reached the 404 middleware only after ${visited} layers (2 built-ins + 200 routes): matching is a linear scan in registration order`);
  await c.close();
}

out("\n--- §18.4 mounting rewrites req.url ---");
{
  const app = express();
  const router = express.Router();
  let seen;
  router.get("/:id", (req, res) => { seen = { url: req.url, baseUrl: req.baseUrl, originalUrl: req.originalUrl, path: req.path, params: req.params }; res.end(); });
  app.use("/api/todos", router);
  const { base, close } = await start(app);
  await fetch(`${base}/api/todos/42?expand=1`);
  out(`  inside a router mounted at /api/todos, GET /api/todos/42?expand=1 → ${JSON.stringify(seen)}`);
  await close();
}

out("\n--- §18.5 next(\"route\") ---");
{
  const app = express();
  const order = [];
  app.get("/item/:id", (req, res, next) => { order.push("check"); if (req.params.id === "legacy") return next("route"); next(); }, (req, res) => { order.push("modern handler"); res.send("modern"); });
  app.get("/item/:id", (req, res) => { order.push("legacy handler"); res.send("legacy"); });
  const { base, close } = await start(app);
  const a = await (await fetch(`${base}/item/1`)).text();
  const b = await (await fetch(`${base}/item/legacy`)).text();
  out(`  /item/1 → "${a}", /item/legacy → "${b}"; order: ${order.join(" → ")}`);
  out(`  next("route") skips the rest of THIS route's handlers and continues with the next matching route`);
  await close();
}
