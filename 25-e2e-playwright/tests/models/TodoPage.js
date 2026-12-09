// §7 Page Object Model: one class per page (or widget) that owns the locators and the user actions.
// Tests read like the user's intent; selectors live in one place.
import { expect } from "@playwright/test";

export class TodoPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole("heading", { name: "Todos" });
    this.input = page.getByLabel("New todo");
    this.addButton = page.getByRole("button", { name: "Add" });
    this.items = page.getByRole("listitem");
    this.status = page.getByRole("status");
    this.error = page.getByRole("alert");
    this.filterGroup = page.getByRole("group", { name: "Filter" });
  }

  async goto() {
    await this.page.goto("/todos.html");
    await expect(this.heading).toBeVisible();
  }

  async add(text) {
    await this.input.fill(text);
    await this.addButton.click();
    await expect(this.item(text)).toBeVisible();     // wait for the round trip so callers can assert immediately
  }

  item(text) {
    return this.items.filter({ hasText: text });      // locator chaining: refine by content
  }

  async toggle(text) {
    await this.item(text).getByRole("checkbox").click();
  }

  async remove(text) {
    await this.item(text).getByRole("button", { name: `Delete ${text}` }).click();
    await expect(this.item(text)).toHaveCount(0);
  }

  async filter(name) {
    await this.filterGroup.getByRole("button", { name }).click();
    await expect(this.filterGroup.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }

  async texts() {
    return this.items.locator("label").allTextContents();
  }
}
