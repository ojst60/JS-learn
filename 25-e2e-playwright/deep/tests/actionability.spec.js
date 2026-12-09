// README §20: what Playwright waits for before acting, what its errors say, and retrying vs non-retrying assertions.
import { test, expect } from "@playwright/test";
import { recorder, lines } from "../lib/record.js";

const record = recorder("actionability");

test("a click waits for a covering overlay to disappear", async ({ page }) => {
  await page.setContent(`
    <button onclick="this.textContent = 'clicked'">Buy</button>
    <div id="overlay" style="position:fixed;inset:0;background:#0003"></div>
    <script>setTimeout(() => overlay.remove(), 400)</script>`);
  const t0 = Date.now();
  await page.getByRole("button", { name: "Buy" }).click();
  record(`overlay removed after 400 ms: click() waited ${Date.now() - t0} ms; button text now "${await page.getByRole("button").textContent()}"`);
});

test("the call log when a click can never happen", async ({ page }) => {
  await page.setContent(`<button>Buy</button><div class="overlay" style="position:fixed;inset:0"></div>`);
  const error = await page.getByRole("button", { name: "Buy" }).click({ timeout: 1000 }).catch((e) => e);
  record(`covered for ever, click({ timeout: 1000 }):\n${lines(error.message, 12).map((l) => `    ${l}`).join("\n")}`);
  const longer = await page.getByRole("button", { name: "Buy" }).click({ timeout: 4000 }).catch((e) => e);
  const waits = lines(longer.message, 400).map((l) => l.match(/waiting (\d+)ms/)?.[1]).filter(Boolean);
  record(`the retry back-off over 4 s (every "waiting Nms" line of the call log): ${waits.join(", ")}`);
});

test("disabled and moving elements", async ({ page }) => {
  await page.setContent(`
    <button disabled>Pay</button>
    <style>@keyframes slide { from { transform: translateX(0) } to { transform: translateX(300px) } }</style>
    <button id="moving" style="animation: slide 1s linear infinite">Moving</button>`);
  const disabled = await page.getByRole("button", { name: "Pay" }).click({ timeout: 600 }).catch((e) => e);
  record(`disabled button: ${lines(disabled.message, 40).filter((l) => /not enabled|retrying/.test(l)).slice(0, 2).join(" | ")}`);
  const moving = await page.getByRole("button", { name: "Moving" }).click({ timeout: 600 }).catch((e) => e);
  record(`infinitely animated button: ${lines(moving.message, 40).filter((l) => /not stable|retrying/.test(l)).slice(0, 2).join(" | ")}`);
});

test("force and trial", async ({ page }) => {
  await page.setContent(`
    <button onclick="window.buttonClicks = (window.buttonClicks || 0) + 1">Buy</button>
    <div style="position:fixed;inset:0" onclick="window.overlayClicks = (window.overlayClicks || 0) + 1"></div>`);
  await page.getByRole("button", { name: "Buy" }).click({ force: true });
  const forced = await page.evaluate(() => ({ button: window.buttonClicks ?? 0, overlay: window.overlayClicks ?? 0 }));
  record(`click({ force: true }) on a covered button: skips the checks, then clicks the POINT: button handler ${forced.button}, overlay handler ${forced.overlay}`);
  const trial = await page.getByRole("button", { name: "Buy" }).click({ trial: true, timeout: 600 }).catch((e) => e);
  record(`click({ trial: true }) runs the checks without clicking: ${trial instanceof Error ? `throws (${lines(trial.message, 1)[0]})` : "passes"}`);
  await page.getByRole("button", { name: "Buy" }).dispatchEvent("click");
  record(`dispatchEvent("click") fires the DOM event directly: button handler ${await page.evaluate(() => window.buttonClicks ?? 0)}`);
});

test("strictness", async ({ page }) => {
  await page.setContent(`<ul><li>Book</li><li>Cart</li><li>Map</li></ul>`);
  const error = await page.getByRole("listitem").click({ timeout: 1000 }).catch((e) => e);
  record(`click on a locator matching 3 elements:\n${lines(error.message, 6).map((l) => `    ${l}`).join("\n")}`);
  record(`count() and all() are not strict: count = ${await page.getByRole("listitem").count()}, texts = ${JSON.stringify(await page.getByRole("listitem").allTextContents())}`);
});

test("retrying versus non-retrying assertions", async ({ page }) => {
  await page.setContent(`<p id="status">loading</p><script>setTimeout(() => document.getElementById("status").textContent = "ready", 300)</script>`);
  const snapshot = await page.locator("#status").textContent();
  let plain;
  try { expect(snapshot).toBe("ready"); plain = "passed"; } catch (e) { plain = `failed at once: ${lines(e.message, 3).join(" ")}`; }
  record(`expect(await locator.textContent()).toBe("ready"): ${plain}`);
  const t0 = Date.now();
  await expect(page.locator("#status")).toHaveText("ready");
  record(`await expect(locator).toHaveText("ready"): passed after retrying for ${Date.now() - t0} ms`);
});

test("expect.poll and toPass for things that are not locators", async ({ page, request }) => {
  await page.setContent(`<script>window.count = 0; setInterval(() => window.count++, 50)</script>`);
  await expect.poll(() => page.evaluate(() => window.count), { intervals: [50] }).toBeGreaterThan(5);
  record(`expect.poll(() => page.evaluate(...)).toBeGreaterThan(5): passed (polls a function until the matcher passes)`);
  let attempts = 0;
  await expect(async () => {
    attempts++;
    const res = await request.get("/api/todos", { headers: { "X-Namespace": "poll-demo" } });
    expect(res.status()).toBe(200);
    expect(attempts).toBeGreaterThanOrEqual(3);           // pretend the backend is eventually consistent
  }).toPass({ intervals: [20] });
  record(`expect(async () => { …several assertions… }).toPass(): passed on attempt ${attempts}`);
});
