// README §16: Testing Library in depth (RTL 16, user-event 14, jsdom via jest-environment-jsdom 29).
import { useEffect, useState } from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { recorder } from "../lib/record.cjs";

const record = recorder("jest-rtl");
const EVENTS = ["pointerover", "pointerenter", "mouseover", "mouseenter", "pointermove", "mousemove", "pointerdown", "mousedown", "focus", "focusin", "pointerup", "mouseup", "click",
  "keydown", "keypress", "beforeinput", "input", "keyup", "change", "blur", "focusout"];
function listen(el) {
  const seen = [];
  for (const type of EVENTS) el.addEventListener(type, () => seen.push(type));
  return seen;
}

test("user.click vs fireEvent.click: the events a real click produces", async () => {
  render(<><button>Save</button><button>Other</button></>);
  const button = screen.getByRole("button", { name: "Save" });
  const seen = listen(button);
  fireEvent.click(button);
  record(`fireEvent.click: ${seen.join(" ")}`);
  seen.length = 0;
  const user = userEvent.setup();
  await user.click(button);
  record(`user.click:      ${seen.join(" ")}`);
  record(`focus moved to the button: fireEvent no, user.click ${document.activeElement === button ? "yes" : "no"}`);
});

test("user.type: the events for each character", async () => {
  render(<label>Name <input /></label>);
  const input = screen.getByLabelText("Name");
  const user = userEvent.setup();
  await user.click(input);
  const seen = listen(input);
  await user.type(input, "ab");
  record(`user.type(input, "ab") after focusing it: ${seen.join(" ")}`);
  seen.length = 0;
  fireEvent.change(input, { target: { value: "abc" } });
  record(`fireEvent.change(input, { target: { value } }): ${seen.join(" ") || "(no keyboard events)"}, value ${input.value}`);
});

test("interactions a user could not perform", async () => {
  const onClick = jest.fn();
  render(<><button disabled onClick={onClick}>Disabled</button><button style={{ pointerEvents: "none" }} onClick={onClick}>Covered</button></>);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Disabled" }));
  record(`user.click on a disabled button: handler calls ${onClick.mock.calls.length}`);
  let message = "no error";
  try { await user.click(screen.getByRole("button", { name: "Covered" })); } catch (e) { message = e.message.split("\n")[0]; }
  record(`user.click on pointer-events: none → ${message}`);
  fireEvent.click(screen.getByRole("button", { name: "Covered" }));
  record(`fireEvent.click on the same element: handler calls ${onClick.mock.calls.length} (fireEvent checks nothing)`);
});

test("query cost on a large DOM", () => {
  const rows = Array.from({ length: 300 }, (_, i) => i);
  render(<table><tbody>{rows.map((i) => <tr key={i}><td>item {i}</td><td><button>Edit item {i}</button></td></tr>)}</tbody></table>);
  const time = (label, fn, reps = 5) => { fn(); const t0 = performance.now(); for (let i = 0; i < reps; i++) fn(); return `${label} ${((performance.now() - t0) / reps).toFixed(1)} ms`; };
  record(`300-row table, one query each: ${[
    time("getByText", () => screen.getByText("item 150")),
    time("getByTestId-like querySelector", () => document.querySelector("tr:nth-child(151) button")),
    time("getByRole(button, name)", () => screen.getByRole("button", { name: "Edit item 150" })),
    time("getByRole(button, name, hidden: true)", () => screen.getByRole("button", { name: "Edit item 150", hidden: true })),
  ].join(" · ")}`);
});

test("findBy timeout and the error it prints", async () => {
  function Late() { const [show, setShow] = useState(false); useEffect(() => { const t = setTimeout(() => setShow(true), 150); return () => clearTimeout(t); }, []); return show ? <p>ready</p> : <p>loading</p>; }
  render(<Late />);
  let message;
  try { await screen.findByText("ready", {}, { timeout: 50 }); } catch (e) { message = e.message.split("\n")[0]; }
  record(`findByText with timeout 50 ms, element appears at 150 ms → ${message}`);
  expect(await screen.findByText("ready")).toBeInTheDocument();          // default timeout 1000 ms
  record("findByText with the default 1000 ms timeout: found");
});

test("the act() warning, reproduced", async () => {
  const errors = jest.spyOn(console, "error").mockImplementation(() => {});
  function Loader({ load }) { const [data, setData] = useState("…"); useEffect(() => { load().then(setData); }, [load]); return <p>{data}</p>; }
  let resolve;
  render(<Loader load={() => new Promise((r) => { resolve = r; })} />);
  resolve("done");
  await new Promise((r) => setTimeout(r, 10));                            // the update happens while nobody is awaiting it in act
  record(`state update outside act → console.error: ${String(errors.mock.calls[0]?.[0]).split("\n")[0]}`);
  record(`IS_REACT_ACT_ENVIRONMENT set by RTL: ${globalThis.IS_REACT_ACT_ENVIRONMENT}`);
  errors.mockClear();
  let resolve2;
  render(<Loader load={() => new Promise((r) => { resolve2 = r; })} />);
  await act(async () => { resolve2("done 2"); });
  expect(await screen.findByText("done 2")).toBeInTheDocument();
  record(`same update awaited inside act/findBy → console.error calls: ${errors.mock.calls.length}`);
});

test("what jsdom does not implement", () => {
  document.head.insertAdjacentHTML("beforeend", "<style>.hidden { display: none }</style>");
  render(<><div className="hidden">styled away</div><p style={{ width: "200px" }}>box</p><canvas /></>);
  const box = screen.getByText("box");
  const virtualConsole = jest.spyOn(console, "error").mockImplementation(() => {});
  const canvasContext = document.querySelector("canvas").getContext("2d");
  const facts = {
    "innerText": typeof box.innerText,
    "getBoundingClientRect().width": box.getBoundingClientRect().width,
    "offsetWidth": box.offsetWidth,
    "scrollIntoView": typeof box.scrollIntoView,
    "window.matchMedia": typeof window.matchMedia,
    "IntersectionObserver": typeof window.IntersectionObserver,
    "canvas.getContext('2d')": String(canvasContext),
    "stylesheet display:none → toBeVisible": (() => { try { expect(screen.getByText("styled away")).toBeVisible(); return "visible"; } catch { return "not visible (jsdom applies <style> rules)"; } })(),
  };
  record(`jsdom: ${Object.entries(facts).map(([k, v]) => `${k} = ${v}`).join(" · ")}`);
  record(`canvas getContext printed: ${String(virtualConsole.mock.calls[0]?.[0]?.message ?? virtualConsole.mock.calls[0]?.[0]).split("\n")[0]}`);
});
