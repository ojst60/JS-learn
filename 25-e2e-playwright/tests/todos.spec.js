// §6–7 A CRUD flow through a page object. Each test gets its own server namespace (fixtures.js),
// so these run fully in parallel despite mutating data.
import { test, expect } from "./fixtures.js";

test.describe("todos", () => {
  test("shows the seeded items and the count", async ({ todoPage }) => {
    await expect(todoPage.items).toHaveCount(2);
    await expect(todoPage.items.locator("label")).toHaveText(["Read the Playwright docs", "Write a page object"]);   // ordered array assertion
    await expect(todoPage.status).toHaveText("1 item left");
    await expect(todoPage.item("Read the Playwright docs").getByRole("checkbox")).toBeChecked();
  });

  test("adds, completes, filters and deletes", async ({ todoPage }) => {
    await todoPage.add("Run the suite");
    await expect(todoPage.items).toHaveCount(3);
    await expect(todoPage.status).toHaveText("2 items left");
    await expect(todoPage.input).toBeEmpty();

    await todoPage.toggle("Run the suite");
    await expect(todoPage.item("Run the suite")).toHaveClass(/done/);
    await expect(todoPage.status).toHaveText("1 item left");

    await todoPage.filter("Done");
    expect(await todoPage.texts()).toEqual(["Read the Playwright docs", "Run the suite"]);
    await todoPage.filter("Active");
    expect(await todoPage.texts()).toEqual(["Write a page object"]);
    await todoPage.filter("All");

    await todoPage.remove("Run the suite");
    await expect(todoPage.items).toHaveCount(2);
  });

  test("survives a reload because the API persists it", async ({ todoPage, page }) => {
    await todoPage.add("Persisted");
    await page.reload();
    await expect(todoPage.item("Persisted")).toBeVisible();
  });

  test("ignores blank input", async ({ todoPage }) => {
    await todoPage.input.fill("   ");
    await todoPage.addButton.click();
    await expect(todoPage.items).toHaveCount(2);
  });

  test("keyboard: Enter submits, Tab moves focus", async ({ todoPage, page }) => {
    await todoPage.input.fill("Via keyboard");
    await page.keyboard.press("Enter");
    await expect(todoPage.item("Via keyboard")).toBeVisible();
    await todoPage.input.focus();
    await page.keyboard.press("Tab");
    await expect(todoPage.addButton).toBeFocused();
  });
});
