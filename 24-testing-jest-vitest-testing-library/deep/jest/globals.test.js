// What does a test see? Globals and realms in Jest's jsdom environment (compare globals-node.test.js and Vitest's).
const { recorder } = require("../lib/record.cjs");
const { describeGlobals } = require("../lib/globals.cjs");
test("globals in jest-environment-jsdom", () => {
  const record = recorder("globals-jest-jsdom");
  record(JSON.stringify(describeGlobals()));
});
