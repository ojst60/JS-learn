// §12 Accessibility scans with axe-core (@axe-core/playwright).
import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures.js";

for (const path of ["/", "/todos.html", "/login.html", "/about.html"]) {
  test(`${path} has no detectable accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])     // which rule sets to apply
      .analyze();
    // Attach the full report to the HTML reporter, then assert
    await test.info().attach(`axe${path.replace(/\W/g, "_")}`, { body: JSON.stringify(results.violations, null, 2), contentType: "application/json" });
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
