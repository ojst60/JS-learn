import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// Broken-on-purpose Vitest fixtures, run one at a time by deep/run-labs.mjs. Deliberately NO setup file:
// this mirrors a project that set `globals: false` and never registered Testing Library's cleanup.
export default defineConfig({
  root: fileURLToPath(new URL("../..", import.meta.url)),
  oxc: { jsx: { runtime: "automatic" } },
  test: { environment: "jsdom", include: ["deep/fixtures/vitest/**/*.test.{js,jsx}"] },
});
