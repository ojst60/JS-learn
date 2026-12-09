// README §27: ARIA snapshots and axe in depth.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { recorder } from "../lib/record.js";

const record = recorder("a11y");

test("aria snapshot of the main navigation", async ({ page }) => {
  await page.goto("/todos.html");
  const yaml = await page.getByRole("navigation", { name: "Main" }).ariaSnapshot();
  record(`ariaSnapshot() of nav on /todos.html:\n${yaml.split("\n").map((l) => `    ${l}`).join("\n")}`);
  await expect(page.getByRole("navigation", { name: "Main" })).toMatchAriaSnapshot(`
    - navigation "Main":
      - link "Home"
      - link "Todos"
      - link "Login"
      - link "Account"
      - link "About"
  `);
  record("toMatchAriaSnapshot with the expected tree: passed (structure and names, not pixels or CSS)");
});

test("axe on a page with deliberate problems", async ({ page }) => {
  await page.setContent(`<!doctype html><html lang="en"><head><title>bad</title></head><body><main>
    <h1>Your order</h1>
    <input type="email" placeholder="Email">
    <button style="color:#bbb;background:#fff">Pay now</button>
    <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
    <div id="x"></div><div id="x"></div>
    <a href="#"></a>
  </main></body></html>`);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  record(`violations (${results.violations.length}):`);
  for (const v of results.violations) record(`    ${v.id.padEnd(22)} impact ${String(v.impact).padEnd(9)} nodes ${v.nodes.length}  ${v.help}`);
  record(`incomplete ("needs review", not failures): ${results.incomplete.map((v) => v.id).join(", ") || "none"}; passes: ${results.passes.length} rules`);
  const scoped = await new AxeBuilder({ page }).include("h1").analyze();
  record(`include("h1") only: ${scoped.violations.length} violations`);
  const disabled = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).disableRules(["color-contrast"]).analyze();
  record(`disableRules(["color-contrast"]): ${disabled.violations.map((v) => v.id).join(", ")}`);
  record(`the placeholder-only input PASSED the label rule: ${results.passes.some((p) => p.id === "label")} (axe accepts a non-empty placeholder as an accessible name; users still lose it as soon as they type)`);
  record("duplicate ids were not reported: axe 4.14 tags duplicate-id as deprecated and wcag2a-obsolete (WCAG 2.2 removed success criterion 4.1.1 Parsing)");
  expect(results.violations.map((v) => v.id)).toEqual(expect.arrayContaining(["image-alt", "link-name", "color-contrast"]));
});
