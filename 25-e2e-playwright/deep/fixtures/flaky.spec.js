import { test, expect } from "@playwright/test";
test("fails on the first attempt only", async ({}, testInfo) => {
  expect(testInfo.retry, "attempt number").toBeGreaterThan(0);
});
