import { test, expect } from "@playwright/test";
test("soft assertions keep going", async ({ page }) => {
  await page.setContent(`<h1>Cart</h1><p id="total">$10</p><button disabled>Place order</button>`);
  await expect.soft(page.locator("#total")).toHaveText("$12", { timeout: 300 });
  await expect.soft(page.getByRole("button", { name: "Place order" })).toBeEnabled({ timeout: 300 });
  await expect(page.getByRole("heading")).toHaveText("Cart");            // still runs after two soft failures
});
