"use strict";
// The exports-vs-module.exports trap.

exports.works = "exports.x = ... attaches to module.exports";

// This reassigns the LOCAL variable `exports`. module.exports is untouched.
// Importers never see `broken`.
exports = { broken: "this is lost" };
