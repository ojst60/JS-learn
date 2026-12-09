// Shared helpers for the expert labs (README §12–§19).
// Importing this module installs the same jsdom globals as ../../setup-dom.js, so Knockout can be required
// afterwards (Knockout looks for `document` and friends on the global object when its file is evaluated).
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tick, window } from "../../setup-dom.js";

export { tick, window };
export const topicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const require = createRequire(join(topicDir, "package.json"));

// Knockout builds installed side by side (package.json aliases): see README §16 for which repo resolves which.
export const KO_PACKAGES = { "3.4.0": "ko340", "3.5.0-beta": "ko350beta", "3.5.1": "ko351", "3.5.3": "knockout" };
export function loadKnockout(version = "3.5.3", { debug = false } = {}) {
  const pkg = KO_PACKAGES[version];
  if (!pkg) throw new Error(`unknown Knockout version ${version}`);
  return require(`${pkg}/build/output/knockout-latest${debug ? ".debug" : ""}.js`); // each path is a separate instance
}

// Bind `html` inside a fresh container attached to the document; returns the container.
export function mount(ko, html, viewModel = {}) {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  ko.applyBindings(viewModel, host);
  return host;
}
export function unmount(ko, host) {
  ko.cleanNode(host);
  host.remove();
}

// Run fn and return "ok" or the error's first lines, for printing expected failures.
export function attempt(fn, maxLength = 200) {
  try {
    const value = fn();
    return value === undefined ? "ok" : value;
  } catch (error) {
    return `${error.name}: ${error.message.split("\n").join(" / ")}`.slice(0, maxLength);
  }
}

export const out = (...args) => console.log(...args);
export const section = (title) => console.log(`\n--- ${title} ---`);
