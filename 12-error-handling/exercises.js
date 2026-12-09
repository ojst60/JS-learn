"use strict";
// =====================================================================
// 12. ERROR HANDLING — exercises
// Run:  node 12-error-handling/exercises.js
// Full descriptions in README.md §16.
// =====================================================================

const assert = require("node:assert/strict");


// ===================== BEGINNER =====================

// 1. Anatomy: Error, TypeError, RangeError. Print name, message, first two stack lines.
// TODO


// 2. Trigger TypeError, RangeError, ReferenceError, SyntaxError (JSON.parse) in separate try/catch.
// TODO


// 3. try/catch/finally order with logs; predict for throwing and non-throwing.
// TODO


// 4. divide(a, b): RangeError on b === 0, TypeError on non-numbers.
// TODO


// 5. safeJsonParse(text, fallback).
// TODO


// 6. finally cleanup: open flag set true, work may throw, finally sets false.
// TODO


// ===================== INTERMEDIATE =====================

// 7. AppError, ValidationError(field), NotFoundError(resource, id), PermissionError(action).
// TODO


// 8. handle(fn): 400/404/403 mapping, rethrow others.
// TODO


// 9. loadConfig(text) wrapping JSON.parse errors with cause.
// TODO


// 10. finally-return trap: show error lost; then fix.
// TODO


// 11. Async escape: setTimeout throw not caught by try/catch. Use process.on("uncaughtException").
// TODO


// 12. createOrder validation with specific ValidationErrors. Feed 6 inputs.
// TODO


// 13. Same as 12 with result objects collecting ALL errors. Compare designs in a comment.
// TODO


// 14. retry(fn, attempts) -> AggregateError on total failure.
// TODO


// ===================== ADVANCED =====================

// 15. node:assert tests for divide, safeJsonParse, handle (assert.throws with name/message).
// TODO


// 16. serializeError / deserializeError with recursive cause. Round-trip.
// TODO


// 17. withErrorBoundary(fn, { onError, fallback }) preserving fn.length and fn.name.
// TODO


// 18. parseStack(err) -> [{ fn, file, line, col }], skipping node:internal.
// TODO


// 19. assertNever(value) in a switch default. Explain the pattern.
// TODO


// 20. circuitBreaker(fn, { failureThreshold, resetMs }) with injectable now().
// TODO


// 21. main() with exitCode, cause-chain logging, unhandledRejection, finally "shutting down".
// TODO
