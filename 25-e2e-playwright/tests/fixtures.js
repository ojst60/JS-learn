// §8 Custom fixtures: extend the base `test` with things every spec needs.
// Import { test, expect } from "./fixtures.js" instead of "@playwright/test".
import { test as base, expect } from "@playwright/test";
import { TodoPage } from "./models/TodoPage.js";

export const test = base.extend({
  // Test isolation for a SHARED server: every request from this test (browser page AND `request` client)
  // carries an X-Namespace header, and the server keeps a separate, freshly seeded store per namespace.
  // Parallel tests therefore never see each other's data, and no "reset" step is needed.
  // The first version of this file reset one global store before each test; with 5 workers that
  // deleted other tests' data mid-run and produced exactly the flakiness this topic warns about.
  extraHTTPHeaders: async ({}, use, testInfo) => {
    await use({ "X-Namespace": `${testInfo.project.name}-${testInfo.testId}` });
  },

  // A ready-to-use page object
  todoPage: async ({ page }, use) => {
    const todoPage = new TodoPage(page);
    await todoPage.goto();
    await use(todoPage);
  },

  // A page that is already logged in (cookie set via the API, no UI clicking: faster and less flaky)
  loggedInPage: async ({ page, request }, use) => {
    const res = await request.post("/api/login", { data: { username: "ada", password: "lovelace" } });
    expect(res.ok()).toBeTruthy();
    const cookies = await request.storageState();     // cookies the API context received
    await page.context().addCookies(cookies.cookies);
    await use(page);
  },

  // Explicit reset of THIS test's namespace, for tests that want a known state mid-way
  resetApi: async ({ request }, use) => {
    await use(async () => { await request.post("/api/reset"); });
  },
});

export { expect };
