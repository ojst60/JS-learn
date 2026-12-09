import { defineConfig } from "vitest/config";

// Vitest reads this (and vite.config if present). No Babel: Vite's own transformer handles JSX and ESM natively,
// which is why Vitest starts in a fraction of Jest's time. Vitest 4 runs on Vite 8, whose transformer is oxc
// (Rust); the old `esbuild: { jsx: "automatic" }` option is ignored there with a warning.
export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "jsdom",
    include: ["vitest/**/*.test.{js,jsx}"],
    setupFiles: ["./vitest/setup.js"],
    globals: false,                    // import { describe, it, expect } explicitly (set true to mimic Jest)
    clearMocks: true,
    restoreMocks: true,
    coverage: { provider: "v8", include: ["src/**"], exclude: ["src/exercises/**"], reporter: ["text-summary"] },
  },
});
