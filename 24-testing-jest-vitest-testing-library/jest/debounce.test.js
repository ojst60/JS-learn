// =====================================================================
// §4–5 jest.fn() spies and fake timers for setTimeout-based code.
// =====================================================================
import { debounce, retry } from "../src/debounce.js";

describe("debounce", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("calls once after the quiet period, with the last arguments", () => {
    const fn = jest.fn();                            // a mock function records every call
    const debounced = debounce(fn, 100);

    debounced("a");
    debounced("b");
    debounced("c");
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith("c");
    expect(fn.mock.calls).toEqual([["c"]]);         // raw access to the recorded calls
  });

  it("can be cancelled", () => {
    const fn = jest.fn();
    const debounced = debounce(fn, 50);
    debounced();
    debounced.cancel();
    jest.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("retry", () => {
  it("retries until success and reports attempt numbers", async () => {
    const sleep = jest.fn().mockResolvedValue(undefined);          // no real waiting
    const task = jest.fn()
      .mockRejectedValueOnce(new Error("fail 1"))                   // queue of outcomes
      .mockRejectedValueOnce(new Error("fail 2"))
      .mockResolvedValue("ok");

    await expect(retry(task, { attempts: 5, delayMs: 10, sleep })).resolves.toBe("ok");
    expect(task).toHaveBeenCalledTimes(3);
    expect(task.mock.calls.map(([attempt]) => attempt)).toEqual([0, 1, 2]);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([10, 20]);   // exponential backoff
  });

  it("throws the last error when attempts run out", async () => {
    const task = jest.fn().mockRejectedValue(new Error("always"));
    await expect(retry(task, { attempts: 2, sleep: async () => {} })).rejects.toThrow("always");
    expect(task).toHaveBeenCalledTimes(2);
  });
});
