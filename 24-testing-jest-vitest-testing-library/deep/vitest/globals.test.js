import { test } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { recorder } = require("../lib/record.cjs");
const { describeGlobals } = require("../lib/globals.cjs");
test("globals in Vitest's jsdom environment", () => {
  recorder("globals-vitest-jsdom")(JSON.stringify(describeGlobals()));
});
