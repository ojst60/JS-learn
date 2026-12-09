// README §17: what module mocks, spies and the clearMocks/restoreMocks options really do (Jest 29 + babel-jest).
import { recorder } from "../lib/record.cjs";
import * as pricing from "../lib/pricing.js";

const record = recorder("jest-mocks");
const fetchUser = jest.fn();

describe("once-values queued in one test", () => {
  test("test 1 queues two values and consumes one", () => {
    fetchUser.mockReturnValueOnce("A").mockReturnValueOnce("B");
    expect(fetchUser()).toBe("A");
  });
  test("test 2 calls the 'same' mock again", () => {
    const value = fetchUser();
    record(`clearMocks + restoreMocks: test 2 got ${JSON.stringify(value)} from a mockReturnValueOnce queued in test 1; mock.calls.length now ${fetchUser.mock.calls.length}`);
  });
});

test("spying on an export does not intercept calls made inside the module", () => {
  jest.spyOn(pricing, "basePrice").mockReturnValue(100);
  record(`spyOn(pricing, "basePrice") → pricing.basePrice("book") = ${pricing.basePrice("book")}, pricing.priceWithTax("book") = ${pricing.priceWithTax("book")} (still uses the real basePrice)`);
});

test("restoreMocks put the original back after the previous test", () => {
  record(`next test: pricing.basePrice("book") = ${pricing.basePrice("book")}`);
  expect(pricing.basePrice("book")).toBe(10);
});

test("jest.isolateModules gives a fresh module registry", () => {
  let a, b;
  jest.isolateModules(() => { a = require("../lib/counter-module.js"); });
  jest.isolateModules(() => { b = require("../lib/counter-module.js"); });
  const shared = require("../lib/counter-module.js");
  a.next(); a.next(); b.next(); shared.next();
  record(`isolateModules: registry A counted ${a.next()}, registry B ${b.next()}, the file's own registry ${shared.next()}`);
});

test("toBeInstanceOf across realms (Node errors in Jest)", () => {
  let error;
  try { require("node:fs").readFileSync("/definitely/not/here"); } catch (e) { error = e; }
  record(`fs error: instanceof Error ${error instanceof Error}, code ${error.code}; expect(err).toBeInstanceOf(Error) ${(() => { try { expect(error).toBeInstanceOf(Error); return "passes"; } catch { return "FAILS"; } })()}; expect(err).toMatchObject({ code: "ENOENT" }) ${(() => { try { expect(error).toMatchObject({ code: "ENOENT" }); return "passes"; } catch { return "FAILS"; } })()}`);
});
