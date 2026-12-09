import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useCounter } from "../src/hooks/useCounter.js";

describe("useCounter (vitest)", () => {
  it("increments", () => {
    const { result } = renderHook(() => useCounter(0, 3));
    act(() => result.current.increment());
    expect(result.current.count).toBe(3);
  });
});
