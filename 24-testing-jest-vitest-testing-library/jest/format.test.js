// =====================================================================
// §5 Time: inject `now`, or fake the system clock with jest.useFakeTimers().setSystemTime
// =====================================================================
import { formatPrice, greeting, relativeDay } from "../src/format.js";

describe("formatPrice", () => {
  it("formats cents as currency", () => {
    expect(formatPrice(1999)).toBe("$19.99");
    // Intl puts a NON-BREAKING space (U+00A0) before the currency sign. A test with a normal space fails
    // with two visually identical strings in the diff. Assert the real character, or normalize first.
    expect(formatPrice(123456, { locale: "de-DE", currency: "EUR" })).toBe("1.234,56 €");
    expect(formatPrice(123456, { locale: "de-DE", currency: "EUR" }).replace(/ /g, " ")).toBe("1.234,56 €");
  });
});

describe("relativeDay with an injected clock", () => {
  const now = new Date(2024, 10, 12, 15);           // 12 Nov 2024, 15:00 local
  it.each([
    [new Date(2024, 10, 12, 1), "today"],
    [new Date(2024, 10, 13), "tomorrow"],
    [new Date(2024, 10, 11, 23, 59), "yesterday"],
    [new Date(2024, 0, 1), "2024-01-01"],
  ])("%s → %s", (date, expected) => {
    expect(relativeDay(date, now)).toBe(expected);
  });
});

describe("greeting with fake timers", () => {
  afterEach(() => jest.useRealTimers());             // ALWAYS restore, or later tests inherit the fake clock

  it("says good morning before noon", () => {
    jest.useFakeTimers().setSystemTime(new Date(2024, 10, 12, 9));
    expect(greeting("Ada")).toBe("Good morning, Ada");   // the default `new Date()` is now fake
  });

  it("says good afternoon between 12:00 and 18:00", () => {
    jest.useFakeTimers().setSystemTime(new Date(2024, 10, 12, 13));
    expect(greeting("Ada")).toBe("Good afternoon, Ada");
  });

  it("says good evening after 18:00", () => {
    jest.useFakeTimers().setSystemTime(new Date(2024, 10, 12, 20));
    expect(greeting("Ada")).toBe("Good evening, Ada");
    expect(Date.now()).toBe(new Date(2024, 10, 12, 20).getTime());
  });
});
