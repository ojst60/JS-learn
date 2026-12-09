import { test as base, expect } from "@playwright/test";
// An auto fixture that fails any test whose page logs console.error or throws an uncaught exception.
const test = base.extend({
  failOnBrowserErrors: [async ({ page }, use) => {
    const errors = [];
    page.on("console", (msg) => { if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`); });
    page.on("pageerror", (err) => errors.push(`uncaught: ${err.message}`));
    await use();
    expect(errors, "the page reported errors").toEqual([]);
  }, { auto: true }],
});
test("a page with a broken script", async ({ page }) => {
  await page.setContent(`<button>Pay</button><script>console.error("payment widget failed to load"); undefinedFunction();</script>`);
  await expect(page.getByRole("button", { name: "Pay" })).toBeVisible();     // the visible UI looks fine
});
