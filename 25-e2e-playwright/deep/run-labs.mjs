// README §20–§29: runs the expert labs and prints what they observed.
// 1) the lab projects (setup → authenticated, and labs): passing tests that assert the behaviour they document
// 2) fixtures: specs broken on purpose, each run alone with the JSON reporter and checked against the expected outcome
// Run: node deep/run-labs.mjs   (from the topic folder)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const cli = "node_modules/playwright/cli.js";
const env = { ...process.env, FORCE_COLOR: "0", CI: "" };
const pw = (args, extraEnv = {}) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", env: { ...env, ...extraEnv }, maxBuffer: 64 * 1024 * 1024 });
const strip = (s) => s.replace(/\u001b\[[0-9;]*m/g, "");
let failures = 0;
const fail = (msg) => { failures++; console.log(`✘ ${msg}`); };
rmSync("deep/.out", { recursive: true, force: true });
rmSync("deep/.auth", { recursive: true, force: true });

console.log("=== 1. lab projects ===");
const labs = pw(["test", "-c", "deep/playwright.config.js", "--reporter=list"]);
console.log(strip(labs.stdout).split("\n").filter((l) => /^\s+\d+ (passed|failed|skipped|flaky)/.test(l)).join("\n"));
if (labs.status !== 0) fail(`lab projects failed:\n${strip(labs.stdout).slice(-3000)}\n${labs.stderr}`);
for (const [title, file] of [["§20 actionability and assertions", "actionability"], ["§21 network, HAR, WebSocket, clock", "network"], ["§22 fixture order", "fixtures"], ["§24 setup project + storageState", "auth"], ["§27 ARIA snapshots and axe", "a11y"]]) {
  const path = `deep/.out/${file}.txt`;
  console.log(`\n=== ${title} ===\n${existsSync(path) ? readFileSync(path, "utf8").trimEnd().split("\n").map((l) => `  ${l}`).join("\n") : "  (missing)"}`);
}

// ---------------------------------------------------------------- fixtures
const F = (spec, args = [], extraEnv = {}) => {
  const r = pw(["test", "-c", "deep/fixtures/playwright.config.js", "--reporter=json", ...args, `deep/fixtures/${spec}`], extraEnv);
  let report;
  try { report = JSON.parse(r.stdout); } catch { report = null; }
  return { status: r.status, report, stderr: r.stderr };
};
const tests = (report) => {
  const out = [];
  const walk = (suite) => { for (const s of suite.specs ?? []) for (const t of s.tests) out.push({ title: s.title, ...t }); for (const c of suite.suites ?? []) walk(c); };
  for (const s of report?.suites ?? []) walk(s);
  return out;
};
const firstError = (t) => strip(t.results.find((r) => r.errors?.length)?.errors[0].message ?? "").split("\n").filter(Boolean);
const check = (label, ok, details) => { console.log(`${ok ? "✔" : "✘"} ${label}`); for (const d of details) console.log(`    ${d}`); if (!ok) failures++; };

console.log("\n=== 2. fixtures: broken on purpose ===");
{
  const r = F("soft.spec.js");
  const t = tests(r.report)[0];
  const errs = t.results[0].errors.map((e) => strip(e.message).split("\n")[0]);
  check(`expect.soft: exit ${r.status}, status ${t.status}, ${errs.length} errors reported in ONE run`, r.status === 1 && errs.length === 2, errs);
}
{
  rmSync("deep/.out/snapshots", { recursive: true, force: true });
  const base = F("visual.spec.js", ["--update-snapshots=all"])   // "=all": a bare flag would swallow the spec path as its value;
  const changed = F("visual.spec.js", [], { CHANGE: "1" });
  const t = tests(changed.report)[0];
  const msg = [...new Set(firstError(t).filter((l) => /pixels|different/.test(l)).map((l) => l.replace(/^\s*-\s*/, "").trim()))].slice(0, 2);
  const files = t.results[0].attachments.filter((a) => a.path).map((a) => `${a.name} (${a.path.split("/").slice(-1)[0]})`);
  check(`visual: baseline run exit ${base.status}; after a 2px padding change exit ${changed.status}`, base.status === 0 && changed.status === 1, [...msg, `attachments: ${files.join(", ")}`]);
}
{
  const r = F("console-guard.spec.js");
  const t = tests(r.report)[0];
  check(`console guard fixture: exit ${r.status}, although the visible UI assertion passed`, r.status === 1, firstError(t).filter((l) => /console\.error|uncaught|errors/.test(l)).slice(0, 4));
}
{
  const r = F("flaky.spec.js", ["--retries=1"]);
  const t = tests(r.report)[0];
  check(`retries=1, fails on attempt 0 only: exit ${r.status}, test status "${t.status}", stats ${JSON.stringify(r.report.stats).replace(/"(startTime|duration)":[^,}]+,?/g, "")}`, r.status === 0 && t.status === "flaky", [`attempts: ${t.results.map((x) => `retry ${x.retry} ${x.status}`).join(", ")}`]);
}
{
  const r = F("repeat.spec.js", ["--repeat-each=3"]);
  const all = tests(r.report);
  check(`--repeat-each=3: exit ${r.status}, ${all.length} runs: ${all.map((t) => t.status).join(", ")}`, r.status === 1 && all.filter((t) => t.status === "unexpected").length === 1, []);
}
{
  const r = F("worker-restart.spec.js");
  const all = tests(r.report);
  const rows = all.map((t) => { const res = t.results[0]; const ann = (res.annotations ?? t.annotations ?? []).find((a) => a.type === "beforeAllRuns"); return `"${t.title}": ${res.status}, workerIndex ${res.workerIndex}${ann ? `, beforeAll had run ${ann.description}× in this worker` : ""}`; });
  const indexes = all.map((t) => t.results[0].workerIndex);
  check(`a failing test replaces the worker (workers: 1): exit ${r.status}`, r.status === 1 && indexes[2] !== indexes[0], rows);
}
{
  const r = F("serial.spec.js");
  const all = tests(r.report);
  check(`describe.configure({ mode: "serial" }): exit ${r.status}`, r.status === 1 && all[2].status === "skipped", all.map((t) => `"${t.title}": ${t.status}${t.results.length ? "" : " (never ran)"}`));
}
{
  const r = F("soft.spec.js", ["--trace=on"]);
  const t = tests(r.report)[0];
  const trace = t.results[0].attachments.find((a) => a.name === "trace")?.path;
  const listing = trace ? spawnSync("unzip", ["-l", trace], { encoding: "utf8" }).stdout.split("\n").filter((l) => /\d+\s+\S+\s+\S+\s+\S/.test(l) && !/Archive|Length/.test(l)) : [];
  const names = listing.map((l) => l.trim().split(/\s+/).slice(3).join(" "));
  const group = (re) => names.filter((n) => re.test(n)).length;
  check(`--trace=on: ${trace ? `${(statSync(trace).size / 1024).toFixed(0)} KB trace.zip with ${names.length} files` : "no trace"}`, Boolean(trace), [`*.trace (actions, DOM snapshots): ${group(/\.trace$/)} · *.network: ${group(/\.network$/)} · *.stacks: ${group(/\.stacks$/)} · screencast/ frames: ${group(/^screencast\//)} · src/ (test source): ${group(/^src\//)} · resources/: ${group(/^resources\//)} · attachments/: ${group(/^attachments\//)}`]);
}
{
  const listShard = (s) => strip(pw(["test", "-c", "deep/fixtures/playwright.config.js", "--list", `--shard=${s}`]).stdout).split("\n").filter((l) => /›/.test(l)).map((l) => l.trim().split(" › ")[0].replace(/:\d+:\d+$/, ""));
  const one = listShard("1/2"), two = listShard("2/2");
  const files = (xs) => [...new Set(xs)].join(", ");
  check(`--shard: 1/2 gets ${one.length} tests, 2/2 gets ${two.length}`, one.length + two.length > 0, [`shard 1/2 files: ${files(one)}`, `shard 2/2 files: ${files(two)}`]);
}

if (failures) { console.log(`\n${failures} lab check(s) failed`); process.exitCode = 1; }
