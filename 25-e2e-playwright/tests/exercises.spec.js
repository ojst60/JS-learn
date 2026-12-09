// =====================================================================
// 25. EXERCISES. Each test.fixme is a placeholder that shows up in the report; replace it with a real test.
// Full descriptions in README.md §17.
// =====================================================================
import { test } from "./fixtures.js";

test.describe("exercises", () => {
  // ===================== BEGINNER =====================
  test.fixme("1. about page: the slow-endpoint link has the right href and the heading is level 1", async () => {});
  test.fixme("2. todos: adding three items updates the count text correctly (singular/plural)", async () => {});
  test.fixme("3. todos: the Done filter shows only checked items; All restores them", async () => {});
  test.fixme("4. login: empty fields show the server's error (no native validation: the form is novalidate)", async () => {});
  test.fixme("5. nav: every link in the main navigation returns a 200 page (loop over links, goto, assert status)", async () => {});
  test.fixme("6. keyboard-only: complete the login flow using only page.keyboard (Tab, type, Enter)", async () => {});

  // ===================== INTERMEDIATE =====================
  test.fixme("7. page object: add toggleAll() to TodoPage and test it", async () => {});
  test.fixme("8. fixture: a `seededTodos` fixture that POSTs 5 items via request before the test; use it in two tests", async () => {});
  test.fixme("9. network: delay /api/todos by 2s with a route handler and assert the empty list + status text while loading", async () => {});
  test.fixme("10. network: assert the POST body sent when adding a todo (route + request.postDataJSON())", async () => {});
  test.fixme("11. api: deleting a missing id returns 404; PATCH with a non-boolean done is still stored (document the bug)", async () => {});
  test.fixme("12. visual: snapshot the todos list after adding an item; then change styles.css and read the diff", async () => {});
  test.fixme("13. a11y: introduce a violation (remove a label) and assert axe reports `label` for the right node", async () => {});
  test.fixme("14. mobile: tag a todos test @mobile and make it pass on the Pixel 7 project (touch, viewport)", async () => {});

  // ===================== ADVANCED =====================
  test.fixme("15. globalSetup: log in once, save storageState to a file, and use it via `use: { storageState }` in a dedicated project", async () => {});
  test.fixme("16. trace viewer: force a failure, run with --trace on, open the trace, and write down what each panel shows", async () => {});
  test.fixme("17. parallel safety: delete the extraHTTPHeaders fixture, run the suite 3 times, record the flaky tests, then restore it and explain why namespacing fixed them", async () => {});
  test.fixme("18. retries: make a test fail on the first attempt only (use testInfo.retry) and prove retries: 1 passes it", async () => {});
  test.fixme("19. custom matcher: expect.extend({ toHaveTodoCount }) wrapping toHaveCount + toHaveText on the status", async () => {});
  test.fixme("20. CI: write a GitHub Actions or Azure Pipelines YAML that installs browsers, runs with 2 shards, and uploads the HTML report", async () => {});
  test.fixme("21. codegen: record a flow with `npm run codegen`, then refactor the generated test into the page object style", async () => {});
  test.fixme("22. compare with Cypress: rewrite todos.spec.js in Cypress syntax in a comment and list 5 differences", async () => {});
});
