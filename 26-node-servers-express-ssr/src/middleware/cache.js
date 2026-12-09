import { createHash } from "node:crypto";
import { LRUCache } from "lru-cache";

// §8 Two layers of caching for GET responses:
//  1. an in-memory LRU on the server (saves recomputing / calling upstream),
//  2. HTTP caching headers so browsers and CDNs can skip the request entirely (ETag → 304, Cache-Control).
export function cacheGet({ ttlMs = 60_000, max = 500, cacheControl = "private, max-age=60" } = {}) {
  const store = new LRUCache({ max, ttl: ttlMs });

  return function cacheMiddleware(req, res, next) {
    if (req.method !== "GET") return next();
    const key = req.originalUrl;
    const hit = store.get(key);

    const send = (body, source) => {
      const etag = `"${createHash("sha1").update(body).digest("base64url")}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", cacheControl);
      res.setHeader("X-Cache", source);
      if (req.get("if-none-match") === etag) return res.status(304).end();   // client already has it
      res.type("application/json").send(body);
    };

    if (hit) return send(hit, "HIT");

    // Intercept res.json so we can store what the handler produces
    const originalJson = res.json.bind(res);
    res.json = data => {
      const body = JSON.stringify(data);
      if (res.statusCode === 200) store.set(key, body);
      return send(body, "MISS");
    };
    next();
  };
}
