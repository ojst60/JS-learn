// README §18: Testing Library's waitFor with Vitest's fake timers.
import { test, expect, vi, afterEach } from "vitest";
import { useEffect, useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const record = require("../lib/record.cjs").recorder("vitest-waitfor");

function Delayed() { const [ok, setOk] = useState(false); useEffect(() => { const t = setTimeout(() => setOk(true), 500); return () => clearTimeout(t); }, []); return <p>{ok ? "loaded" : "loading"}</p>; }
const realSetTimeout = globalThis.setTimeout;                         // captured before any faking
const raceAgainstRealTime = (promise, ms) => Promise.race([promise.then(() => "resolved", (e) => `rejected: ${e.message.split("\n")[0].slice(0, 60)}`), new Promise((r) => realSetTimeout(() => r(`still pending after ${ms} ms of real time`), ms))]);
afterEach(() => vi.useRealTimers());

test("waitFor + vi.useFakeTimers()", async () => {
  vi.useFakeTimers();
  render(<Delayed />);
  record(`jest global defined: ${typeof globalThis.jest !== "undefined"}; waitFor(loaded) → ${await raceAgainstRealTime(waitFor(() => expect(screen.getByText("loaded")).toBeInTheDocument()), 1500)}`);
});

test("waitFor + vi.useFakeTimers({ shouldAdvanceTime: true })", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<Delayed />);
  record(`shouldAdvanceTime: waitFor(loaded) → ${await raceAgainstRealTime(waitFor(() => expect(screen.getByText("loaded")).toBeInTheDocument()), 1500)}`);
});

test("or drive the clock explicitly", async () => {
  vi.useFakeTimers();
  render(<Delayed />);
  await vi.advanceTimersByTimeAsync(500);
  record(`advanceTimersByTimeAsync(500) then getByText: ${screen.getByText("loaded").textContent}`);
});
