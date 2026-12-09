// Modelled on a real production Playwright config: same shape.
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT) || 4173;
const IS_CI = process.env.CI?.toLowerCase().trim() === "true";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,                       // files AND tests within files run in parallel workers
  forbidOnly: IS_CI,                         // a stray test.only must not pass CI
  retries: IS_CI ? 2 : 0,                    // retry flaky tests in CI only; locally you want to see the failure
  workers: IS_CI ? 2 : undefined,            // default: half the CPU cores
  timeout: 15_000,                           // per test
  expect: { timeout: 5_000 },                // per retrying assertion (toBeVisible, toHaveText, …)
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",                 // traces, screenshots, videos of failures

  use: {
    baseURL: `http://localhost:${PORT}`,     // page.goto("/todos.html") resolves against this
    trace: "on-first-retry",                 // record a trace when a test fails and is retried: open with `npx playwright show-trace`
    screenshot: "only-on-failure",
    video: "off",
    locale: "en-GB",
    timezoneId: "Europe/London",
  },

  // Start the app before the tests and stop it after. reuseExistingServer lets you keep `npm run serve` running locally.
  webServer: {
    command: "node app/server.js",
    url: `http://localhost:${PORT}/healthz`,
    reuseExistingServer: !IS_CI,
    env: { PORT: String(PORT) },
    timeout: 20_000,
  },

  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Mobile emulation: viewport, user agent, touch, isMobile fixture. Only runs tests tagged @mobile.
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
});
