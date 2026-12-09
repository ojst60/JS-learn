// Broken-on-purpose specs, run one at a time by deep/run-labs.mjs with the JSON reporter. Never part of the suite.
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.js/,
  workers: 1,
  retries: 0,
  outputDir: "../../test-results/deep-fixtures",
  snapshotPathTemplate: "../.out/snapshots/{arg}{ext}",          // baselines for the visual fixture live in deep/.out
  use: { viewport: { width: 400, height: 200 } },
});
