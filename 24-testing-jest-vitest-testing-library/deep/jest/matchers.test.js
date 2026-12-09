// README §22.2: custom matchers with expect.extend: readable failures, .not, and asymmetric use.
import { recorder } from "../lib/record.cjs";
const record = recorder("jest-matchers");

expect.extend({
  toBeMoney(received, currency) {
    const pass = typeof received === "object" && received !== null && Number.isInteger(received.minor) && received.currency === currency;
    return {
      pass,
      message: () => `${this.utils.matcherHint(`${this.isNot ? ".not" : ""}.toBeMoney`, "received", "currency")}\n\n` +
        `Expected ${this.isNot ? "not " : ""}money in ${this.utils.printExpected(currency)} with integer minor units\n` +
        `Received: ${this.utils.printReceived(received)}`,
    };
  },
});

test("a custom matcher, passing, negated, and inside other matchers", () => {
  expect({ minor: 1999, currency: "USD" }).toBeMoney("USD");
  expect({ minor: 19.99, currency: "USD" }).not.toBeMoney("USD");
  expect({ total: { minor: 500, currency: "EUR" }, id: 7 }).toEqual({ total: expect.toBeMoney("EUR"), id: expect.any(Number) });
  let message;
  try { expect({ minor: 19.99, currency: "USD" }).toBeMoney("USD"); } catch (e) { message = e.message; }
  record(`failure message:\n${message}`);
});
