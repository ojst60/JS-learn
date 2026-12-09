'use strict';

function formatPrice(cents, { locale = "en-US", currency = "USD" } = {}) {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

function formatPercent(ratio, digits = 0) {
  return `${(ratio * 100).toFixed(digits)}%`;
}

// Never imported by src/index.jsx: tree-shaking drops it from the app bundle (index.js proves it)
function formatBytes(bytes) {
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return `${bytes.toFixed(1)} ${units[i]}`;
}

// A tiny library: the Rollup build turns this into dist-lib/index.mjs + index.cjs (a dual package).
const VERSION = "1.0.0";

exports.VERSION = VERSION;
exports.formatBytes = formatBytes;
exports.formatPercent = formatPercent;
exports.formatPrice = formatPrice;
//# sourceMappingURL=index.cjs.map
