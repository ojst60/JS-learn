// README §21: network control in depth: route precedence and fallback, the waitForResponse race,
// HAR record and replay, WebSocket mocking, and the browser clock.
import { test, expect } from "@playwright/test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { recorder } from "../lib/record.js";

const record = recorder("network");
test.use({ extraHTTPHeaders: { "X-Namespace": `network-${Date.now()}` } });

test("route precedence: the LAST registered handler runs first", async ({ page }) => {
  const order = [];
  await page.route("**/api/todos", (route) => { order.push("A (registered first)"); return route.fulfill({ json: [{ id: 1, text: "from A", done: false }] }); });
  await page.route("**/api/todos", (route) => { order.push("B (registered second)"); return route.fallback(); });
  await page.goto("/todos.html");
  await expect(page.getByText("from A")).toBeVisible();
  record(`two handlers on one URL, B calls route.fallback(): ${order.join(" → ")}`);

  await page.unrouteAll();
  const order2 = [];
  await page.route("**/api/todos", (route) => { order2.push("A"); return route.fulfill({ json: [] }); });
  await page.route("**/api/todos", (route) => { order2.push("B"); return route.continue(); });
  await page.reload();
  await expect(page.getByRole("listitem")).toHaveCount(2);              // the real API's two seeded todos
  record(`same, but B calls route.continue(): ${order2.join(" → ")} → the request went to the real server (A never ran)`);
});

test("waitForResponse must start BEFORE the action", async ({ page }) => {
  await page.goto("/todos.html");
  await page.getByLabel("New todo").fill("late listener");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "late listener" })).toBeVisible();
  const late = await page.waitForResponse("**/api/todos", { timeout: 1000 }).then(() => "caught it", (e) => `missed: ${e.message.split("\n")[0]}`);
  record(`listening after the click: ${late}`);

  await page.getByLabel("New todo").fill("early listener");
  const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/todos") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Add" }).click();
  const response = await responsePromise;
  record(`listening before the click: ${response.request().method()} ${response.status()} ${JSON.stringify(await response.json())}`);
});

test("HAR: record real traffic once, replay it later", async ({ browser, baseURL }) => {
  const har = "deep/.out/todos.har";
  rmSync(har, { force: true });
  const recordCtx = await browser.newContext({ baseURL, extraHTTPHeaders: { "X-Namespace": `har-record-${Date.now()}` } });
  const recordPage = await recordCtx.newPage();
  await recordPage.routeFromHAR(har, { url: "**/api/**", update: true });     // update: true = record
  await recordPage.request.post("/api/todos", { data: { text: "only in the recording" } });
  await recordPage.goto("/todos.html");
  await expect(recordPage.getByRole("listitem")).toHaveCount(3);
  await recordCtx.close();                                                      // the HAR is written when the context closes
  const entries = JSON.parse(readFileSync(har, "utf8")).log.entries.map((e) => `${e.request.method} ${new URL(e.request.url).pathname} → ${e.response.status}`);
  record(`recorded ${har}: ${entries.join(", ")} (the POST sent with recordPage.request is not in it: HARs record the PAGE's traffic)`);

  const replayCtx = await browser.newContext({ baseURL, extraHTTPHeaders: { "X-Namespace": `har-replay-${Date.now()}` } });   // a FRESH server namespace: 2 todos
  const replayPage = await replayCtx.newPage();
  await replayPage.routeFromHAR(har, { url: "**/api/**", notFound: "abort" });
  await replayPage.goto("/todos.html");
  await expect(replayPage.getByRole("listitem")).toHaveCount(3);
  record(`replayed in a fresh namespace (server has 2 todos): page shows ${await replayPage.getByRole("listitem").count()}, including "${await replayPage.getByRole("listitem").last().textContent()}"`);
  await replayCtx.close();
  expect(existsSync(har)).toBe(true);
});

test("WebSocket mocking without a server", async ({ page }) => {
  await page.routeWebSocket("wss://stock.example.test/live", (ws) => {
    ws.onMessage((message) => ws.send(JSON.stringify({ echo: message, inStock: 3 })));   // no connectToServer(): fully mocked
  });
  await page.setContent(`<ul id="log"></ul><script>
    const ws = new WebSocket("wss://stock.example.test/live");
    ws.onopen = () => ws.send("sku-123");
    ws.onmessage = (e) => { const li = document.createElement("li"); li.textContent = e.data; document.getElementById("log").append(li); };
  </script>`);
  await expect(page.getByRole("listitem")).toHaveCount(1);
  record(`page.routeWebSocket: the page sent "sku-123" and received ${await page.getByRole("listitem").textContent()}`);
});

test("page.clock: control time inside the browser", async ({ page }) => {
  await page.clock.install({ time: new Date("2030-01-01T09:00:00Z") });
  await page.setContent(`<p id="t"></p><script>
    const end = Date.now() + 15 * 60_000;                                     // session expires in 15 minutes
    const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); document.getElementById("t").textContent = s ? "Session expires in " + Math.floor(s / 60) + "m " + (s % 60) + "s" : "Session expired"; };
    tick(); setInterval(tick, 1000);
  </script>`);
  const start = await page.locator("#t").textContent();
  await page.clock.fastForward("05:00");
  const later = await page.locator("#t").textContent();
  await page.clock.runFor(10 * 60_000);
  await expect(page.locator("#t")).toHaveText("Session expired");
  record(`page.clock.install at 09:00: "${start}" → fastForward("05:00"): "${later}" → runFor(10 min): "${await page.locator("#t").textContent()}" (15 minutes of app time in well under a second)`);
  await page.clock.setFixedTime(new Date("2030-06-01T12:00:00Z"));
  record(`setFixedTime: Date.now() in the page = ${await page.evaluate(() => new Date().toISOString())}`);
});
