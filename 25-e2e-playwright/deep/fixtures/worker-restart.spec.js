import { test, expect } from "@playwright/test";
let beforeAllRuns = 0;
test.beforeAll(() => { beforeAllRuns++; });
test("one", async ({}, testInfo) => { testInfo.annotations.push({ type: "beforeAllRuns", description: String(beforeAllRuns) }); });
test("two fails", async () => { expect(1).toBe(2); });
test("three", async ({}, testInfo) => { testInfo.annotations.push({ type: "beforeAllRuns", description: String(beforeAllRuns) }); });
