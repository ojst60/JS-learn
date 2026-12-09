import { test, expect } from "@playwright/test";
test("visual diff of a component", async ({ page }) => {
  const padding = process.env.CHANGE ? "18px" : "16px";                    // a 2px change, like a design-token bump
  await page.setContent(`<style>body{margin:0;font:16px sans-serif} .card{margin:20px;padding:${padding};border:2px solid #333;width:200px}</style><div class="card">Add to cart</div>`);
  await expect(page.locator(".card")).toHaveScreenshot("card.png");
});
