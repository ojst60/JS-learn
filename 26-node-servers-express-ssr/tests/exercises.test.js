// =====================================================================
// 26. EXERCISES — node:test todos. Replace each with a real test (and the code it needs in src/).
// Full descriptions in README.md §16.
// =====================================================================
import { test, describe } from "node:test";

describe("exercises", () => {
  // ===================== BEGINNER =====================
  test.todo("1. GET /api/todos/:id returns the todo; 404 JSON for a missing one; 400 for id=0");
  test.todo("2. POST /api/todos rejects text over 200 chars with details { field, max }");
  test.todo("3. add GET /api/version reading package.json once at startup (not per request)");
  test.todo("4. add a middleware that rejects requests without an Accept header containing json on /api/*, with 406");
  test.todo("5. /legacy?q= with an ampersand and quotes is escaped correctly; add a <%- %> block for trusted markup and test it");
  test.todo("6. express.static: a missing file under /public falls through to the JSON 404 (not an HTML one)");

  // ===================== INTERMEDIATE =====================
  test.todo("7. rate limiting: a middleware allowing 5 requests per 10s per IP (Map of timestamps); 429 with Retry-After");
  test.todo("8. validation: a validate(schema) middleware using a tiny schema format or TypeBox; apply to POST/PATCH");
  test.todo("9. auth: tokens expire (sign with expiresIn: '1s', wait, expect 401 'Session expired'); add POST /api/refresh");
  test.todo("10. roles: requireRole('admin') middleware; ada is admin, bob is not; protect DELETE /api/todos/:id");
  test.todo("11. cache: invalidate the LRU entry for /api/expensive on POST /api/expensive/reset; test MISS after it");
  test.todo("12. CORS: add cors for an allowlist of origins; test preflight OPTIONS and a disallowed origin");
  test.todo("13. logging: capture log entries with a fake logger and assert one entry per request with status and ms");
  test.todo("14. SSR data: pass ?lang=de and render a translated title on the server; assert hydration state matches");

  // ===================== ADVANCED =====================
  test.todo("15. streaming SSR: renderToPipeableStream with a <Suspense> boundary; assert the shell arrives before the data");
  test.todo("16. upstream calls: an /api/weather route calling a fake upstream with an http.Agent({ keepAlive }); retry once on 503; timeout at 2s (AbortSignal.timeout)");
  test.todo("17. graceful shutdown: start server.js as a child process, send SIGTERM mid-request, assert the in-flight request completes and the process exits 0");
  test.todo("18. sessions vs JWT: implement server-side sessions (Map + signed session id cookie) alongside JWT; compare in a comment");
  test.todo("19. ETag for the SSR page: hash the HTML, support If-None-Match → 304, and measure bytes saved");
  test.todo("20. security headers: configure helmet's CSP with a nonce for the inline state script; verify the header and that the page still hydrates in Playwright (topic 25)");
  test.todo("21. health vs readiness: /healthz (process alive) and /readyz (dependencies reachable); readiness fails when the fake usersApi rejects");
  test.todo("22. Dockerfile: multi-stage build for this server (node:24-alpine, non-root user, HEALTHCHECK); run it and hit /healthz");
});
