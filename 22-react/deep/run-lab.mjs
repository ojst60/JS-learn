// Bundles deep/lab.jsx with esbuild and runs it in jsdom with React's development build.
// Run: node deep/run-lab.mjs   (from 22-react, after npm install)
import * as esbuild from "esbuild";
import { JSDOM } from "jsdom";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: "http://localhost/", pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
for (const key of ["HTMLElement", "HTMLInputElement", "Event", "MouseEvent", "Node", "getComputedStyle"]) globalThis[key] = dom.window[key];
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

await esbuild.build({ entryPoints: [join(here, "lab.jsx")], outfile: join(here, "dist", "lab.mjs"), bundle: true, platform: "node", format: "esm", jsx: "automatic", packages: "external", logLevel: "warning" });
const { run } = await import(pathToFileURL(join(here, "dist", "lab.mjs")).href);
const results = await run();
for (const [name, lines] of Object.entries(results)) {
  console.log(`\n=== ${name} ===`);
  for (const l of lines) console.log(l);
}
