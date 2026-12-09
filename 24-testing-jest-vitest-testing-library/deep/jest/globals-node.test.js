/** @jest-environment node */
const { recorder } = require("../lib/record.cjs");
const { describeGlobals } = require("../lib/globals.cjs");
test("globals in jest-environment-node", () => {
  const record = recorder("globals-jest-node");
  record(JSON.stringify(describeGlobals()));
});
