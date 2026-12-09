// Gives Node a browser-like global environment with jsdom, the way Jest's jsdom environment or Karma's
// real browser do for legacy test suites. Knockout captures `document` when it LOADS, so this module must be
// imported before anything requires knockout.
import { JSDOM } from "jsdom";

export const dom = new JSDOM(
  `<!doctype html><html lang="en"><head><title>Cart</title></head><body><div id="cart"></div><div id="scratch"></div></body></html>`,
  { url: "https://www.example.com/cart", pretendToBeVisual: true },
);
export const { window } = dom;

globalThis.window = window;
globalThis.document = window.document;
for (const name of Object.getOwnPropertyNames(window)) {
  if (/^(HTML|SVG)\w*Element$|^(Node|Element|Event|Text|Comment|Document|DocumentFragment|CustomEvent|MouseEvent|KeyboardEvent|InputEvent|FocusEvent|UIEvent|DOMParser|Range|NodeFilter|CharacterData)$/.test(name) && !(name in globalThis)) {
    globalThis[name] = window[name];
  }
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true; // React: we flush renders with act(), do not warn

// Wait for Knockout's task scheduler (setTimeout 0 in Node, no MutationObserver) and for promises
export const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
