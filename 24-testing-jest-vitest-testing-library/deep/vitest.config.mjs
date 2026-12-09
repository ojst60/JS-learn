import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Vitest config for the expert labs (README §15–§23): same options as ../vitest.config.mjs.
export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "jsdom",
    include: ["deep/vitest/**/*.test.{js,jsx}"],
    setupFiles: ["./vitest/setup.js"],
    clearMocks: true,
    restoreMocks: true,
  },
});
