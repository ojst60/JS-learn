// §10 Network control: mock, fail, delay, observe. The app code is unchanged; the browser's requests are intercepted.
import { test, expect } from "./fixtures.js";

test.describe("network", () => {
  test("mocks the API so the UI can be tested without real data", async ({ page }) => {
    await page.route("**/api/todos", route => {
      if (route.request().method() !== "GET") return route.continue();     // only mock the GET
      return route.fulfill({ json: [{ id: 99, text: "Mocked todo", done: false }] });
    });
    await page.goto("/todos.html");
    await expect(page.getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("listitem")).toContainText("Mocked todo");
  });

  test("shows an error when the API fails", async ({ page }) => {
    await page.route("**/api/todos", route => route.fulfill({ status: 500, json: { error: "boom" } }));
    await page.goto("/todos.html");
    await expect(page.getByRole("alert")).toHaveText("Could not load todos: Request failed (500)");
  });

  test("shows an error when the network is down", async ({ page }) => {
    await page.route("**/api/todos", route => route.abort("connectionrefused"));
    await page.goto("/todos.html");
    await expect(page.getByRole("alert")).toContainText("Could not load todos");
  });

  test("observes requests the page makes", async ({ page }) => {
    const requests = [];
    page.on("request", req => { if (req.url().includes("/api/")) requests.push(`${req.method()} ${new URL(req.url()).pathname}`); });
    await page.goto("/todos.html");
    await page.getByLabel("New todo").fill("Watched");
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Watched" })).toBeVisible();
    expect(requests).toEqual(["GET /api/todos", "POST /api/todos"]);
  });

  test("modifies a response on the fly", async ({ page }) => {
    await page.route("**/api/todos", async route => {
      const response = await route.fetch();                                  // real request…
      const todos = await response.json();
      await route.fulfill({ response, json: todos.map(t => ({ ...t, text: t.text.toUpperCase() })) });   // …modified reply
    });
    await page.goto("/todos.html");
    await expect(page.getByRole("listitem").first()).toContainText("READ THE PLAYWRIGHT DOCS");
  });
});
