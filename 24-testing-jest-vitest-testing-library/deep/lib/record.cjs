// Labs append what they observe to deep/.out/<name>.txt; deep/run-labs.mjs prints those files.
// (Jest and Vitest decorate console output with stack locations, which would bury the results.)
const fs = require("node:fs");
const path = require("node:path");
const dir = path.join(__dirname, "..", ".out");
function recorder(name) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.txt`);
  fs.writeFileSync(file, "");
  return (line) => fs.appendFileSync(file, `${line}\n`);
}
module.exports = { recorder };
