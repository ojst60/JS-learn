// =====================================================================
// 24. EXERCISES (Jest). Replace each test.todo with real tests. Jest lists todos in its report,
// so this file doubles as your checklist. Full descriptions in README.md §13.
// Targets live in src/exercises/ and src/.
// =====================================================================
import { slugify, truncate } from "../src/exercises/slugify.js";

describe("exercises", () => {
  // ===================== BEGINNER =====================
  test.todo("1. slugify: 6 cases incl. accents, punctuation, spaces; find the bug (hint: leading AND trailing dashes)");
  test.todo("2. truncate: boundary cases (exact length, max 0, empty string, unicode)");
  test.todo("3. cart.total: table of 5 carts with it.each");
  test.todo("4. format.relativeDay: cross-month and cross-year dates with an injected now");
  test.todo("5. debounce: leading-edge variant you write in src/, with fake timers");
  test.todo("6. logger.log: unknown levels fall back to console.log (spy, assert, restored)");

  // ===================== INTERMEDIATE =====================
  test.todo("7. api.getUser: 200 path with injected fetch; 500 path; assert the URL");
  test.todo("8. <Counter>: step input rejects 0 and negatives (stays at 1)");
  test.todo("9. <UserList>: the AbortController aborts on unmount (spy on AbortController.prototype.abort)");
  test.todo("10. <SignupForm>: error message clears after a successful submit");
  test.todo("11. useCounter: reset uses the CURRENT initial after rerender");
  test.todo("12. <Nav>: unknown product id still renders 'Product <id>'");
  test.todo("13. snapshot: add a snapshot of summary() with 3 items, then change a price and read the diff before updating");

  // ===================== ADVANCED =====================
  test.todo("14. write src/components/SearchBox.jsx (debounced input calling onSearch) and test with fake timers + userEvent (user.setup({ advanceTimers: jest.advanceTimersByTime }))");
  test.todo("15. custom render(ui, { route, store }) in jest/test-utils.jsx wrapping MemoryRouter + a context provider; migrate Nav.test to it");
  test.todo("16. msw: install msw, define handlers for /api/users, and rewrite UserList.test without jest.mock");
  test.todo("17. jest.mock with a factory: mock only getUsers and keep getUser real via jest.requireActual");
  test.todo("18. coverage: run jest --coverage, find an uncovered branch in src/, cover it, raise the threshold to 100 for that file");
  test.todo("19. flaky hunt: write a test that passes 9/10 times (real timers + race), run it 20 times, fix it with fake timers");
  test.todo("20. port cart.test.js to vitest/ and compare: imports, vi.fn, timers, run time");

  it("sanity: the targets load", () => {
    expect(typeof slugify).toBe("function");
    expect(typeof truncate).toBe("function");
  });
});
