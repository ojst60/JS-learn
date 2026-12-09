// Playwright config for the expert labs (README §20–§29). The labs are tests that ASSERT the behaviour they
// document and write what they observe to deep/.out/*.txt; deep/run-labs.mjs runs them and prints the files.
import { defineConfig, devices } from "@playwright/test";

const PORT = 4174;                                   // not 4173, so the labs never collide with `npm run serve`
export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,                              // tests inside a file run in order, in one worker (files still run in parallel)
  retries: 0,
  reporter: [["list"]],
  outputDir: "../test-results/deep",
  use: { baseURL: `http://localhost:${PORT}`, locale: "en-GB", timezoneId: "Europe/London" },
  webServer: { command: "node app/server.js", cwd: "..", url: `http://localhost:${PORT}/healthz`, reuseExistingServer: false, env: { PORT: String(PORT) } },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.js/ },                                    // logs in once, saves storageState
    {
      name: "labs",
      testIgnore: /auth\.setup\.js|authenticated\.spec\.js/,
      use: { ...devices["Desktop Chrome"], greeting: "hi from the project config" },      // overrides an option fixture (§22)
    },
    {
      name: "authenticated",
      testMatch: /authenticated\.spec\.js/,
      dependencies: ["setup"],                                                           // runs after `setup` passed
      use: { ...devices["Desktop Chrome"], storageState: "deep/.auth/user.json" },
    },
  ],
});
