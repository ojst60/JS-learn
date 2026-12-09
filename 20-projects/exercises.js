"use strict";
// =====================================================================
// 20. PROJECTS — scaffolder
// Run:  node 20-projects/exercises.js <slug>
// Creates 20-projects/<slug>/ with README.md (requirements checklist),
// index.js, and <slug>.test.js. Never overwrites existing files.
// =====================================================================

const fs = require("node:fs");
const path = require("node:path");
const { projects } = require("./index.js");

const slug = process.argv[2];
const project = projects.find(p => p.slug === slug);

if (!project) {
  console.error(slug ? `Unknown project "${slug}".` : "Usage: node 20-projects/exercises.js <slug>");
  console.error("Available:", projects.map(p => p.slug).join(", "));
  process.exitCode = 1;
} else {
  const dir = path.join(__dirname, slug);
  fs.mkdirSync(dir, { recursive: true });

  // Pull this project's section out of README.md so the checklist travels with the code
  const spec = fs.readFileSync(path.join(__dirname, "README.md"), "utf8");
  const start = spec.indexOf(`## Project ${project.n}:`);
  const end = spec.indexOf("\n## ", start + 1);
  const section = start === -1 ? "" : spec.slice(start, end === -1 ? undefined : end);
  const checklist = section
    .replace(/^\*\*(Must|Should|Could)\*\*$/gm, "### $1")
    .replace(/^- (?!\[)/gm, "- [ ] ");   // bullet → checkbox, skip ones that already are

  // Expert projects get an ES module with the exact exported names the acceptance tests import.
  const EXPERT_STUBS = {
    "test-runner": ["createRunner"],
    signals: ["signal", "computed", "effect", "batch"],
    "json-parser": ["parse", "stringify"],
    bundler: ["bundle"],
    "kv-store": ["open"],
    "virtual-dom": ["h", "mount", "patch"],
  };
  const notImplemented = (name) => `export function ${name}() {\n  throw new Error("not implemented: ${name}");\n}\n`;
  const files = project.expert
    ? {
        "README.md": `# ${project.title}\n\nLevel: ${project.level} · Runs in: ${project.env}\n\nContract and requirements: see "Project ${project.n}" in 20-projects/README.md.\nAcceptance tests: node --test "20-projects/acceptance/${slug}.test.mjs"\n\n${checklist}\n\n## Design notes\n\n- Data structures:\n- Invariants:\n- Trade-offs and alternatives considered:\n`,
        "index.mjs": `// ${project.title}\n// Implement the contract in 20-projects/README.md, then run:\n//   node --test "20-projects/acceptance/${slug}.test.mjs"\n\n${EXPERT_STUBS[slug].map(notImplemented).join("\n")}`,
      }
    : {
        "README.md": `# ${project.title}\n\nLevel: ${project.level} · Runs in: ${project.env}\n\nTick boxes as you complete requirements. \`node 20-projects/index.js\` counts them.\n\n${checklist}\n\n## Notes\n\n- Data design:\n- Functions:\n- Open questions:\n`,
        "index.js": `"use strict";\n// ${project.title}\n// Run: node 20-projects/${slug}/index.js\n\nfunction main() {\n  console.log("TODO: ${project.title}");\n}\n\nif (require.main === module) main();\n\nmodule.exports = { main };\n`,
        [`${slug}.test.js`]: `"use strict";\n// Run: node --test "20-projects/${slug}/*.test.js"\nconst { test } = require("node:test");\nconst assert = require("node:assert/strict");\n\ntest("${project.title}: first requirement", () => {\n  assert.ok(true, "replace with a real test");\n});\n`,
      };

  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) {
      console.log(`skip   ${path.relative(process.cwd(), file)} (exists)`);
    } else {
      fs.writeFileSync(file, content);
      console.log(`create ${path.relative(process.cwd(), file)}`);
    }
  }
  console.log(project.expert
    ? `\nNext: read "Project ${project.n}" in 20-projects/README.md, then make node --test "20-projects/acceptance/${slug}.test.mjs" pass.`
    : `\nNext: open ${slug}/README.md, design the data, build the "Must" tier.`);
}
