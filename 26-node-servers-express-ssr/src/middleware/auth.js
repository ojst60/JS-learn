import jwt from "jsonwebtoken";
import { unauthorized } from "./errors.js";

// §7 Stateless sessions with a signed JSON Web Token in an HttpOnly cookie.
export const COOKIE = "token";

export function issueToken({ username, name }, secret, { expiresIn = "1h" } = {}) {
  return jwt.sign({ sub: username, name }, secret, { expiresIn });       // header.payload.signature (payload is readable, NOT encrypted)
}

export function cookieOptions(secure) {
  return { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 60 * 60 * 1000 };
}

// Middleware factory: configured once, used on any route that needs a user
export function requireAuth(secret) {
  return function requireAuthMiddleware(req, res, next) {
    const token = req.cookies?.[COOKIE] ?? req.get("authorization")?.replace(/^Bearer /i, "");
    if (!token) return next(unauthorized());
    try {
      req.user = jwt.verify(token, secret);                            // throws on bad signature or expiry
      next();
    } catch (err) {
      next(unauthorized(err.name === "TokenExpiredError" ? "Session expired" : "Invalid token"));
    }
  };
}
