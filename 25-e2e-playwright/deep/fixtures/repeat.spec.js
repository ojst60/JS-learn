import { test, expect } from "@playwright/test";
test("fails on the second repetition", async ({}, testInfo) => {
  expect(testInfo.repeatEachIndex).not.toBe(1);
});
