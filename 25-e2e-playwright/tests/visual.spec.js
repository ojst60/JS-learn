// §13 Visual comparison. The first run creates the baseline PNG next to this file; later runs diff against it.
// Baselines are platform-specific (fonts, antialiasing), which is why CI should generate them in Docker.
import { test, expect } from "./fixtures.js";

test.describe("visual", () => {
  test("home page looks the same", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page).toHaveScreenshot("home.png", {
      mask: [page.getByTestId("viewport")],         // hide dynamic regions
      maxDiffPixelRatio: 0.02,                       // tolerate tiny rendering differences
    });
  });

  test("a single element can be snapshotted", async ({ page }) => {
    await page.goto("/todos.html");
    await expect(page.getByRole("listitem")).toHaveCount(2);
    await expect(page.getByRole("group", { name: "Filter" })).toHaveScreenshot("filter-group.png");
  });
});
