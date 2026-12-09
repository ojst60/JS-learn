// =====================================================================
// §7 Testing a hook on its own with renderHook + act.
// =====================================================================
import { act, renderHook } from "@testing-library/react";
import { useCounter } from "../src/hooks/useCounter.js";

describe("useCounter", () => {
  it("increments by the step and never goes below zero", () => {
    const { result } = renderHook(() => useCounter(1, 2));
    expect(result.current.count).toBe(1);

    act(() => result.current.increment());              // state updates must be wrapped in act
    expect(result.current.count).toBe(3);

    act(() => { result.current.decrement(); result.current.decrement(); });
    expect(result.current.count).toBe(0);
  });

  it("reacts to prop changes via rerender", () => {
    const { result, rerender } = renderHook(({ step }) => useCounter(0, step), { initialProps: { step: 1 } });
    act(() => result.current.increment());
    rerender({ step: 10 });
    act(() => result.current.increment());
    expect(result.current.count).toBe(11);
  });
});
