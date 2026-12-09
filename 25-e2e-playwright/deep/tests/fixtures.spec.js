// README §22: fixture scopes, dependencies, auto fixtures, option fixtures, and the exact setup/teardown order.
import { test as base, expect } from "@playwright/test";
import { recorder } from "../lib/record.js";

const record = recorder("fixtures");
const test = base.extend({
  workerDb: [async ({}, use, workerInfo) => {
    record(`  setup    workerDb (scope: worker, workerIndex ${workerInfo.workerIndex})`);
    await use({ connected: true });
    record("  teardown workerDb (after the last test of this worker)");
  }, { scope: "worker" }],
  user: async ({ workerDb }, use) => { record("  setup    user (depends on workerDb)"); await use({ name: "Ada" }); record("  teardown user"); },
  cart: async ({ user }, use) => { record("  setup    cart (depends on user)"); await use([]); record("  teardown cart"); },
  unused: async ({}, use) => { record("  setup    unused (never requested, so this never prints)"); await use(1); },
  consoleGuard: [async ({}, use) => { record("  setup    consoleGuard (auto)"); await use(); record("  teardown consoleGuard (auto)"); }, { auto: true }],
  greeting: ["hello from the fixture default", { option: true }],
});

test("first test asks for cart", async ({ cart }) => {
  record(`  body     test 1 (cart = ${JSON.stringify(cart)})`);
  expect(cart).toEqual([]);
});

test("second test asks for user and an option", async ({ user, greeting }) => {
  record(`  body     test 2 (user = ${user.name}, greeting = "${greeting}")`);
});

test.afterAll(async () => { record("  afterAll hook"); });
