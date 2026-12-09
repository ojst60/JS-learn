"use strict";
// =====================================================================
// 20. PROJECTS — project list and progress
// Run:  node 20-projects/index.js
// Scaffold one: node 20-projects/exercises.js <slug>
// =====================================================================

const fs = require("node:fs");
const path = require("node:path");

const projects = [
  { n: 1, slug: "guessing-game", title: "Number Guessing Game", level: "beginner", env: "node" },
  { n: 2, slug: "unit-converter", title: "Unit Converter CLI", level: "beginner", env: "node" },
  { n: 3, slug: "todo-cli", title: "Todo List CLI with persistence", level: "beginner→intermediate", env: "node" },
  { n: 4, slug: "text-analyzer", title: "Text Analyzer", level: "intermediate", env: "node" },
  { n: 5, slug: "bank-simulator", title: "Bank Account Simulator", level: "intermediate", env: "node" },
  { n: 6, slug: "quiz-app", title: "Quiz App", level: "intermediate", env: "node" },
  { n: 7, slug: "expense-tracker", title: "Expense Tracker with Reports", level: "intermediate", env: "node" },
  { n: 8, slug: "weather-cli", title: "Weather CLI", level: "intermediate→advanced", env: "node + network" },
  { n: 9, slug: "markdown-converter", title: "Markdown-to-HTML Converter", level: "advanced", env: "node" },
  { n: 10, slug: "browser-todo", title: "Browser Todo App", level: "intermediate", env: "browser" },
  { n: 11, slug: "pomodoro", title: "Pomodoro Timer", level: "intermediate", env: "browser" },
  { n: 12, slug: "json-api", title: "JSON API Server with Tests", level: "advanced", env: "node" },
  { n: 13, slug: "static-site-generator", title: "Static Site Generator", level: "advanced", env: "node" },
  { n: 14, slug: "kanban", title: "Capstone: Kanban Board", level: "advanced", env: "browser + node" },
  // Expert track: each has a fixed contract and acceptance tests in acceptance/<slug>.test.mjs
  { n: 15, slug: "test-runner", title: "Expert: a test runner", level: "expert", env: "node", expert: true },
  { n: 16, slug: "signals", title: "Expert: a reactive signals library", level: "expert", env: "node", expert: true },
  { n: 17, slug: "json-parser", title: "Expert: a JSON parser and serializer", level: "expert", env: "node", expert: true },
  { n: 18, slug: "bundler", title: "Expert: an ES-module bundler", level: "expert", env: "node", expert: true },
  { n: 19, slug: "kv-store", title: "Expert: a crash-safe key-value store", level: "expert", env: "node", expert: true },
  { n: 20, slug: "virtual-dom", title: "Expert: a virtual DOM with keyed diffing", level: "expert", env: "node + jsdom", expert: true },
];

function status(slug) {
  const dir = path.join(__dirname, slug);
  if (!fs.existsSync(dir)) return "not started";
  const files = fs.readdirSync(dir);
  const hasCode = files.some(f => f.endsWith(".js") || f.endsWith(".mjs") || f.endsWith(".html"));
  const hasTests = files.some(f => f.endsWith(".test.js")) || fs.existsSync(path.join(__dirname, "acceptance", `${slug}.test.mjs`));
  const readme = path.join(dir, "README.md");
  let done = 0, total = 0;
  if (fs.existsSync(readme)) {
    const text = fs.readFileSync(readme, "utf8");
    done = (text.match(/^- \[x\]/gim) ?? []).length;
    total = done + (text.match(/^- \[ \]/gm) ?? []).length;
  }
  const checklist = total ? `${done}/${total} checked` : "";
  return [hasCode ? "started" : "scaffolded", hasTests ? "has tests" : "", checklist].filter(Boolean).join(", ");
}

console.log("JsLearn projects (see README.md for full specs)\n");
console.table(projects.map(p => ({ "#": p.n, slug: p.slug, title: p.title, level: p.level, env: p.env, status: status(p.slug) })));
console.log("\nScaffold a project:   node 20-projects/exercises.js <slug>");
console.log("Example:              node 20-projects/exercises.js todo-cli");
console.log('Expert track (15–20): acceptance tests →  node --test "20-projects/acceptance/*.test.mjs"   (unstarted projects are skipped)');

module.exports = { projects };
