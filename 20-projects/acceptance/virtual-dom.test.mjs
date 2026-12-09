// Acceptance tests for Project 20: a virtual DOM with keyed diffing. Uses jsdom borrowed from topic 28
// (cd 28-analytics-datalayer-and-third-party-scripts && npm install).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadProject } from "./helpers.mjs";

let JSDOM = null;
try { ({ JSDOM } = createRequire(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "28-analytics-datalayer-and-third-party-scripts", "package.json"))("jsdom")); } catch {}
const project = await loadProject("virtual-dom");
const skip = project.skip || (!JSDOM && "jsdom not found: run npm install in 28-analytics-datalayer-and-third-party-scripts");
const mod = project.mod;

function setup() {
  const { window } = new JSDOM("<!doctype html><div id=root></div>");
  globalThis.document = window.document;
  return window.document.getElementById("root");
}

describe("Project 20: virtual DOM", { skip }, () => {
  test("h() flattens children and drops null/false; mount renders", () => {
    const root = setup();
    mod.mount(mod.h("ul", { id: "list", class: "items" }, [mod.h("li", null, "one"), null, false, ["two", 3]]), root);
    assert.equal(root.innerHTML, '<ul id="list" class="items"><li>one</li>two3</ul>');
  });

  test("patch updates text in place, reusing the same element", () => {
    const root = setup();
    mod.mount(mod.h("p", { class: "msg" }, "hello"), root);
    const p = root.firstChild;
    mod.patch(root, mod.h("p", { class: "msg" }, "goodbye"));
    assert.equal(root.firstChild, p, "same <p> node");
    assert.equal(p.textContent, "goodbye");
  });

  test("patch adds, changes and removes attributes", () => {
    const root = setup();
    mod.mount(mod.h("a", { href: "/old", title: "t", id: "x" }, "link"), root);
    mod.patch(root, mod.h("a", { href: "/new", id: "x", "data-new": "1" }, "link"));
    const a = root.firstChild;
    assert.equal(a.getAttribute("href"), "/new");
    assert.equal(a.hasAttribute("title"), false);
    assert.equal(a.getAttribute("data-new"), "1");
  });

  test("keyed children are moved, not recreated", () => {
    const root = setup();
    const list = (keys) => mod.h("ul", null, keys.map((k) => mod.h("li", { key: k }, k)));
    mod.mount(list(["a", "b", "c", "d"]), root);
    const nodes = Object.fromEntries([...root.querySelectorAll("li")].map((li) => [li.textContent, li]));
    mod.patch(root, list(["d", "a", "c", "e"]));
    const after = [...root.querySelectorAll("li")];
    assert.deepEqual(after.map((li) => li.textContent), ["d", "a", "c", "e"]);
    assert.equal(after[0], nodes.d, "d reused");
    assert.equal(after[1], nodes.a, "a reused");
    assert.equal(after[2], nodes.c, "c reused");
    assert.equal(nodes.b.isConnected, false, "b removed");
  });

  test("event handlers (onClick) are attached once and replaced on patch", () => {
    const root = setup();
    const calls = [];
    mod.mount(mod.h("button", { onClick: () => calls.push("first") }, "go"), root);
    const button = root.firstChild;
    button.click();
    mod.patch(root, mod.h("button", { onClick: () => calls.push("second") }, "go"));
    button.click();
    mod.patch(root, mod.h("button", null, "go"));
    button.click();
    assert.deepEqual(calls, ["first", "second"]);
  });

  test("a different element type replaces the node", () => {
    const root = setup();
    mod.mount(mod.h("div", null, "x"), root);
    mod.patch(root, mod.h("section", null, "x"));
    assert.equal(root.innerHTML, "<section>x</section>");
  });
});
