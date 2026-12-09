// mock.module replaces a module for importers (needs --experimental-test-module-mocks in Node 24).
import { test, mock } from "node:test";
import assert from "node:assert/strict";

test("mock.module swaps node:os for the code under test", async () => {
  const restore = mock.module("node:os", { namedExports: { hostname: () => "mocked-host" } });
  const { hostname } = await import("node:os");
  assert.equal(hostname(), "mocked-host");
  restore.restore();
});
