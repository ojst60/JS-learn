import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { asyncHandler, badRequest, unauthorized } from "../middleware/errors.js";
import { COOKIE, cookieOptions, issueToken, requireAuth } from "../middleware/auth.js";

// Constant-time comparison so response timing doesn't leak how many characters matched
const safeEqual = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function authRouter({ users, secret, secureCookies }) {
  const router = Router();

  router.post("/login", asyncHandler(async (req, res) => {
    const { username, password } = req.body ?? {};
    if (!username || !password) throw badRequest("username and password are required");
    const user = users[username];
    // In real systems passwords are hashed with bcrypt/argon2; compare the hash, never the plaintext.
    if (!user || !safeEqual(user.password, password)) throw unauthorized("Invalid username or password");
    res.cookie(COOKIE, issueToken({ username, name: user.name }, secret), cookieOptions(secureCookies));
    res.json({ name: user.name });
  }));

  router.post("/logout", (req, res) => {
    res.clearCookie(COOKIE, { path: "/" });
    res.status(204).end();
  });

  router.get("/me", requireAuth(secret), (req, res) => {
    res.json({ username: req.user.sub, name: req.user.name, expiresAt: new Date(req.user.exp * 1000).toISOString() });
  });

  return router;
}
