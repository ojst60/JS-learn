// §10 Errors: throw typed errors anywhere; ONE handler at the end turns them into responses.

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
    this.expose = status < 500;               // operational errors (4xx) are safe to show to clients; 5xx are not
  }
}
export const badRequest = (message, details) => new HttpError(400, message, details);
export const unauthorized = (message = "Authentication required") => new HttpError(401, message);
export const notFound = (message = "Not found") => new HttpError(404, message);

// Express 4 does NOT catch rejected promises from async handlers (Express 5 does). Wrap them:
export const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 404 for anything no route matched: must come AFTER all routes and static files
export function notFoundHandler(req, res, next) {
  next(notFound(`Cannot ${req.method} ${req.path}`));
}

// The error handler has FOUR parameters; Express recognises it by arity. Must be registered last.
export function errorHandler(log, { exposeStack = false } = {}) {
  // eslint-disable-next-line no-unused-vars
  return function errorHandlerMiddleware(err, req, res, next) {
    const status = err.status ?? (err.type === "entity.parse.failed" ? 400 : 500);   // body-parser's JSON syntax error
    const expose = err.expose ?? status < 500;
    log.error({ requestId: req.id, status, message: err.message, name: err.name, stack: status >= 500 ? err.stack : undefined });
    if (res.headersSent) return next(err);   // too late to change the response; let Express close the connection
    res.status(status).json({
      error: expose ? err.message : "Internal Server Error",
      details: expose ? err.details : undefined,
      requestId: req.id,
      ...(exposeStack && status >= 500 ? { stack: err.stack } : {}),
    });
  };
}
