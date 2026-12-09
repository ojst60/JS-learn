// §3.8 A plain .js file containing `import`/`export` syntax, in a folder whose package.json has no "type"
// field. Node 22.7+ detects the syntax and runs the file as an ES module instead of failing with
// "Cannot use import statement outside a module". (Still: be explicit with "type" or .mjs in real projects.)
import { basename } from "node:path";
export const detectedAs = "ESM, by syntax detection";
export const file = basename(import.meta.filename);
