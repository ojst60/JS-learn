// Labs append what they observe to deep/.out/<name>.txt. Append-only on purpose: when a test fails, Playwright
// replaces the worker and the spec module loads again, so truncating here would lose earlier lines.
// deep/run-labs.mjs deletes deep/.out before each run.
import { mkdirSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", ".out");
export function recorder(name) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.txt`);
  return (line) => appendFileSync(file, `${line}\n`);
}
// Playwright error messages carry ANSI colours and long call logs: keep the readable lines.
export const lines = (message, n = 12) => message.replace(/\u001b\[[0-9;]*m/g, "").split("\n").map((l) => l.trimEnd()).filter(Boolean).slice(0, n);
