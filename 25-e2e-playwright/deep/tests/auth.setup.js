// README §24: a setup project. Logs in through the real UI ONCE and saves the browser state for other projects.
import { test as setup, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

setup("log in and save storageState", async ({ page }) => {
  await page.goto("/login.html");
  await page.getByLabel("Username").fill("ada");
  await page.getByLabel("Password").fill("lovelace");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Ada" })).toBeVisible();
  await page.evaluate(() => localStorage.setItem("recentlyViewed", JSON.stringify(["sku-1", "sku-2"])));
  mkdirSync("deep/.auth", { recursive: true });
  await page.context().storageState({ path: "deep/.auth/user.json" });
});
