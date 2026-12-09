// §3–5 Navigation, locators, web-first assertions. Tagged @smoke: `npx playwright test --grep @smoke`.
import { test, expect } from "./fixtures.js";

test.describe("smoke @smoke", () => {
  test("home page has the right title and heading", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Playwright Playground/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Playwright Playground");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(5);
  });

  test("navigation links move between pages and mark the current one", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about\.html$/);                       // retrying assertion: waits for the navigation
    await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
    await expect(page.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current", "page");
  });

  test("unknown pages show not found", async ({ page }) => {
    const response = await page.goto("/nope.html");
    expect(response.status()).toBe(404);                                   // non-retrying: a plain value
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  });

  test("waits for slow content without sleeping", async ({ page }) => {
    await page.goto("/about.html");
    await page.getByRole("button", { name: "Load slow data" }).click();
    await expect(page.getByRole("status")).toHaveText("Loading…");
    await expect(page.getByRole("status")).toHaveText("finally");          // auto-waits up to expect.timeout; no waitForTimeout
  });

  test("no console errors on the home page", async ({ page }) => {
    const errors = [];
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    page.on("pageerror", err => errors.push(err.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("mobile viewport renders @mobile", async ({ page, isMobile }) => {
    await page.goto("/");
    const size = page.viewportSize();
    test.info().annotations.push({ type: "viewport", description: `${size.width}x${size.height} isMobile=${isMobile}` });
    await expect(page.getByTestId("viewport")).toHaveText(new RegExp(`Viewport ${size.width}×`));
    if (isMobile) expect(size.width).toBeLessThan(500);                    // the mobile-chrome project emulates a Pixel 7
  });
});
