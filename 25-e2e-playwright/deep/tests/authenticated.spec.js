// README §24: runs in the "authenticated" project, which depends on "setup" and starts every context from its storageState.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { recorder } from "../lib/record.js";

const record = recorder("auth");

test("starts logged in without touching the login page", async ({ page }) => {
  await page.goto("/account.html");
  await expect(page.getByRole("heading", { name: "Welcome, Ada" })).toBeVisible();
  const state = JSON.parse(readFileSync("deep/.auth/user.json", "utf8"));
  const cookie = state.cookies.find((c) => c.name === "session");
  record(`account page: "${await page.getByRole("heading").textContent()}" with no login step`);
  record(`storageState file: cookies [${state.cookies.map((c) => `${c.name} httpOnly=${c.httpOnly} sameSite=${c.sameSite}`).join(", ")}], origins [${state.origins.map((o) => `${o.origin}: localStorage ${o.localStorage.map((e) => e.name).join(",")}`).join("; ")}]`);
  record(`localStorage restored too: ${await page.evaluate(() => localStorage.getItem("recentlyViewed"))}`);
  expect(cookie.httpOnly).toBe(true);
});
