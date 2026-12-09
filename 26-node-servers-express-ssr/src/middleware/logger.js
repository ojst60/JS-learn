// §11 Structured request logging: one JSON object per request when it FINISHES (so we know status and duration).
// Real apps use pino/winston and ship these to a log platform; New Relic/App Insights add tracing on top.
export function requestLogger(log) {
  return function requestLoggerMiddleware(req, res, next) {
    const start = process.hrtime.bigint();
    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      log.info({
        requestId: req.id,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        ms: Math.round(ms * 10) / 10,
        userAgent: req.get("user-agent"),
      });
    });
    next();
  };
}

export const consoleLogger = {
  info: entry => console.log(JSON.stringify({ level: "info", time: new Date().toISOString(), ...entry })),
  error: entry => console.error(JSON.stringify({ level: "error", time: new Date().toISOString(), ...entry })),
};

export const silentLogger = { info() {}, error() {} };   // for tests
