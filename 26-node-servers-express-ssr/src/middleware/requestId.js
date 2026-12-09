import { randomUUID } from "node:crypto";

// §4 A middleware is (req, res, next). This one tags every request with an id, reuses one sent by an
// upstream proxy/CDN if present, and echoes it so client logs and server logs can be correlated.
export function requestId(req, res, next) {
  req.id = req.get("x-request-id") || randomUUID();
  res.setHeader("X-Request-Id", req.id);
  next();                                     // ALWAYS call next() (or end the response), or the request hangs
}
