// §9 Authentication: through the UI once, then via fixtures/API for everything else.
import { test, expect } from "./fixtures.js";

test.describe("login", () => {
  test("rejects wrong credentials with an accessible error", async ({ page }) => {
    await page.goto("/login.html");
    await page.getByLabel("Username").fill("ada");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("Invalid username or password");
    await expect(page).toHaveURL(/login\.html$/);
  });

  test("signs in through the UI and lands on the account page", async ({ page }) => {
    await page.goto("/login.html");
    await page.getByLabel("Username").fill("ada");
    await page.getByLabel("Password").fill("lovelace");
    const responsePromise = page.waitForResponse(res => res.url().includes("/api/login") && res.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in" }).click();
    const response = await responsePromise;                                 // inspect the real network response
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(/account\.html$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, Ada");

    // The session cookie is HttpOnly: invisible to page JS, visible to the test
    const cookies = await page.context().cookies();
    expect(cookies.find(c => c.name === "session")).toMatchObject({ value: "ada", httpOnly: true });
  });

  test("account page redirects anonymous visitors", async ({ page }) => {
    await page.goto("/account.html");
    await expect(page).toHaveURL(/login\.html$/);
  });

  test("fixture logs in via the API: no UI, fast", async ({ loggedInPage }) => {
    await loggedInPage.goto("/account.html");
    await expect(loggedInPage.getByRole("heading", { level: 1 })).toHaveText("Welcome, Ada");
    await loggedInPage.getByRole("button", { name: "Sign out" }).click();
    await expect(loggedInPage).toHaveURL(/\/$/);
    await loggedInPage.goto("/account.html");
    await expect(loggedInPage).toHaveURL(/login\.html$/);
  });

  test("storageState can be saved and reused (what globalSetup does for a whole suite)", async ({ browser, request }) => {
    await request.post("/api/login", { data: { username: "ada", password: "lovelace" } });
    const state = await request.storageState();                             // { cookies, origins }
    const context = await browser.newContext({ storageState: state });      // a fresh browser context, already logged in
    const page = await context.newPage();
    await page.goto("/account.html");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, Ada");
    await context.close();
  });
});
