// §19–§21 What Turborepo hashes, auditing CI definitions and commit rules, and the Docker build context.
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import ignore from "@balena/dockerignore";
import YAML from "yaml";
import { indent, run, section, tempDir, topic } from "./lib/sh.mjs";

// ---------------------------------------------------------------------------------------------
section("19.1 What goes into a Turborepo task hash");
const turboJson = join(topic, "turbo.json");
const originalTurbo = readFileSync(turboJson, "utf8");
const dry = (env = {}) => {
  const r = run(join(topic, "node_modules/.bin/turbo"), ["run", "build", "--dry=json"], {
    cwd: topic,
    env: { ...process.env, TURBO_TELEMETRY_DISABLED: "1", DO_NOT_TRACK: "1", ...env },
  });
  const json = JSON.parse(r.stdout.slice(r.stdout.indexOf("{")));
  return Object.fromEntries(json.tasks.map((t) => [t.taskId, t]));
};
let originalSrc = null;
const touch = (file, text) => {
  const path = join(topic, file);
  const before = existsSync(path) ? readFileSync(path, "utf8") : null;
  writeFileSync(path, text ?? `${before}\n// touched\n`);
  return () => (before === null ? rmSync(path) : writeFileSync(path, before));
};
try {
  const base = dry();
  const format = base["@demo/format#build"];
  console.log(`tasks: ${Object.keys(base).join(", ")}`);
  console.log(
    `@demo/format#build hash ${format.hash}; inputs: ${Object.keys(format.inputs).join(", ")}`,
  );
  console.log(`@demo/web#build depends on ${JSON.stringify(base["@demo/web#build"].dependencies)}`);
  const rows = [];
  const compare = (label, next) =>
    rows.push(
      `  ${label.padEnd(54)} format#build ${next["@demo/format#build"].hash === format.hash ? "same   " : "CHANGED"}  web#build ${next["@demo/web#build"].hash === base["@demo/web#build"].hash ? "same" : "CHANGED"}`,
    );
  const srcFile = `packages/format/src/${readdirSync(join(topic, "packages/format/src"))[0]}`;
  originalSrc = [join(topic, srcFile), readFileSync(join(topic, srcFile), "utf8")];
  let undo = touch(srcFile);
  compare(`edit ${srcFile}`, dry());
  undo();
  undo = touch("packages/format/NOTES.md", "notes\n");
  compare("add packages/format/NOTES.md", dry());
  undo();
  // Only the task's OWN definition in turbo.json is hashed: editing the test task leaves build hashes alone.
  writeFileSync(turboJson, originalTurbo.replace('"outputs": []', '"outputs": ["coverage/**"]'));
  compare('turbo.json: change only the test task ("outputs")', dry());
  writeFileSync(turboJson, JSON.stringify(JSON.parse(originalTurbo)));
  compare("turbo.json: same JSON reformatted on one line", dry());
  // Changing the build task's own definition does change its hash, so compare like with like: same definition, with and without NOTES.md.
  writeFileSync(
    turboJson,
    originalTurbo.replace(
      '"outputs": ["dist/**"]',
      '"outputs": ["dist/**"], "inputs": ["$TURBO_DEFAULT$", "!**/*.md"]',
    ),
  );
  const withInputs = dry();
  undo = touch("packages/format/NOTES.md", "notes\n");
  const withInputsAndNotes = dry();
  undo();
  const same = (a, b, task) => (a[task].hash === b[task].hash ? "same" : "CHANGED");
  rows.push(
    `  ${'add NOTES.md, "inputs": ["$TURBO_DEFAULT$", "!**/*.md"]'.padEnd(54)} format#build ${same(withInputs, withInputsAndNotes, "@demo/format#build").padEnd(7)}  web#build ${same(withInputs, withInputsAndNotes, "@demo/web#build")}`,
  );
  writeFileSync(turboJson, originalTurbo);
  compare("FEATURE_FLAG=1 in the environment (undeclared)", dry({ FEATURE_FLAG: "1" }));
  writeFileSync(
    turboJson,
    originalTurbo.replace(
      '"outputs": ["dist/**"]',
      '"outputs": ["dist/**"], "env": ["FEATURE_FLAG"]',
    ),
  );
  const declared = dry({ FEATURE_FLAG: "0" });
  const declared1 = dry({ FEATURE_FLAG: "1" });
  rows.push(
    `  ${'FEATURE_FLAG 0 → 1 with "env": ["FEATURE_FLAG"] declared'.padEnd(54)} format#build ${declared["@demo/format#build"].hash === declared1["@demo/format#build"].hash ? "same   " : "CHANGED"}  web#build ${declared["@demo/web#build"].hash === declared1["@demo/web#build"].hash ? "same" : "CHANGED"}`,
  );
  console.log(rows.join("\n"));
  console.log(`env mode reported by the dry run: ${format.envMode ?? "(not reported)"}`);
  console.log(
    "→ a task hash covers the package's files, its dependencies' hashes (^build), the task's own definition in turbo.json and",
  );
  console.log(
    "  declared env vars. In strict env mode an undeclared variable is not hashed AND not passed to the task (it silently sees",
  );
  console.log(
    "  nothing); in loose mode it reaches the task unhashed, which gives stale cache hits. Either way: declare it in env.",
  );
} finally {
  writeFileSync(turboJson, originalTurbo);
  if (originalSrc) writeFileSync(...originalSrc);
  rmSync(join(topic, "packages/format/NOTES.md"), { force: true });
}

// ---------------------------------------------------------------------------------------------
section("20.1 Auditing the CI definitions");
{
  const gh = YAML.parse(readFileSync(join(topic, ".github/workflows/ci.yml"), "utf8"));
  const steps = Object.entries(gh.jobs).flatMap(([job, j]) =>
    (j.steps ?? []).map((s) => ({ job, ...s })),
  );
  const uses = steps.filter((s) => s.uses);
  const unpinned = uses.filter((s) => !/@[0-9a-f]{40}$/.test(s.uses));
  const runInjection = steps.filter((s) =>
    /\$\{\{\s*github\.event\.(issue|pull_request|comment|head_commit)/.test(s.run ?? ""),
  );
  const checks = [
    ["top-level permissions declared", JSON.stringify(gh.permissions)],
    [
      "jobs that raise permissions",
      Object.entries(gh.jobs)
        .filter(([, j]) => j.permissions)
        .map(([k, j]) => `${k} ${JSON.stringify(j.permissions)}`)
        .join("; ") || "none",
    ],
    [
      "concurrency group",
      gh.concurrency
        ? `${gh.concurrency.group} (cancel-in-progress ${gh.concurrency["cancel-in-progress"]})`
        : "MISSING",
    ],
    [
      "timeout-minutes on every job",
      Object.entries(gh.jobs)
        .map(([k, j]) => `${k}: ${j["timeout-minutes"] ?? "MISSING (default 360 min)"}`)
        .join(", "),
    ],
    [
      "actions pinned to a commit SHA",
      `${uses.length - unpinned.length} of ${uses.length} (${unpinned.map((s) => s.uses).join(", ")})`,
    ],
    [
      "run: steps interpolating untrusted github.event text",
      runInjection.length ? runInjection.map((s) => s.run).join(" | ") : "none",
    ],
  ];
  for (const [k, v] of checks) console.log(`  ${k.padEnd(52)} ${v}`);
  const az = YAML.parse(readFileSync(join(topic, "azure-pipelines.yml"), "utf8"));
  const azSteps = JSON.stringify(az).match(/"task":"[^"]+"/g) ?? [];
  console.log(
    `  azure-pipelines.yml: trigger ${JSON.stringify(az.trigger)}, pool ${JSON.stringify(az.pool)}, tasks ${[...new Set(azSteps.map((s) => s.slice(8, -1)))].join(", ")}`,
  );
}

section("20.2 Commit message rules: the repo's hook vs commitlint (config-conventional)");
{
  const dir = tempDir("commitlint");
  const messages = [
    "feat(web): add greeting endpoint",
    "feat: add greeting endpoint.",
    "Feat: add greeting endpoint",
    "feat!: drop node 20",
    "fix(Web): crash on empty cart",
    "chore: Update dependencies",
    "wip: stuff",
    `feat(web): ${"a".repeat(80)}`,
  ];
  console.log(`  ${"message".padEnd(44)} hooks/commit-msg.js  commitlint`);
  for (const msg of messages) {
    const file = join(dir, "MSG");
    writeFileSync(file, `${msg}\n`);
    const hook = run(process.execPath, [join(topic, "hooks/commit-msg.js"), file]);
    const lint = run(
      join(topic, "node_modules/.bin/commitlint"),
      ["--extends", "@commitlint/config-conventional"],
      { cwd: topic, input: `${msg}\n` },
    );
    const rule = (lint.out.match(/\[([\w-]+)\]/g) ?? []).join(" ");
    const shown = msg.length > 42 ? `${msg.slice(0, 39)}…` : msg;
    console.log(
      `  ${shown.padEnd(44)} ${(hook.status === 0 ? "pass" : "REJECT").padEnd(20)} ${lint.status === 0 ? "pass" : `REJECT ${rule}`}`,
    );
  }
  console.log(
    '→ two implementations of "Conventional Commits" disagree on edges; pick one source of truth for hooks AND CI.',
  );
}

// ---------------------------------------------------------------------------------------------
section("21.1 The Docker build context, with and without .dockerignore");
{
  const docker = run("docker", ["--version"]);
  console.log(
    `docker on this machine: ${docker.status === 0 ? docker.stdout.trim() : "not installed (the analysis below is static)"}`,
  );
  const rules = ignore().add(
    readFileSync(join(topic, ".dockerignore"), "utf8")
      .split("\n")
      .filter((l) => l && !l.startsWith("#")),
  );
  const all = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const st = statSync(path);
      if (st.isDirectory()) walk(path);
      else all.push({ file: relative(topic, path), bytes: st.size });
    }
  };
  walk(topic);
  const kept = all.filter((f) => !rules.ignores(f.file));
  const mb = (list) => (list.reduce((s, f) => s + f.bytes, 0) / 1e6).toFixed(1);
  console.log(
    `without .dockerignore: ${all.length.toLocaleString("en-GB")} files, ${mb(all)} MB sent to the builder`,
  );
  console.log(
    `with .dockerignore:    ${kept.length.toLocaleString("en-GB")} files, ${mb(kept)} MB`,
  );
  console.log(
    `  e.g. kept: ${kept
      .slice(0, 6)
      .map((f) => f.file)
      .join(", ")} …`,
  );
  console.log(
    `  .env would be sent: ${!rules.ignores(".env")}; README.md: ${!rules.ignores("README.md")}; packages/format/src/index.js: ${!rules.ignores("packages/format/src/index.js")}`,
  );
}

section("21.2 Which edits invalidate which Dockerfile steps (static analysis of the layer order)");
{
  const lines = readFileSync(join(topic, "Dockerfile"), "utf8")
    .replace(/\\\n\s*/g, " ") // join "\" continuation lines into one instruction
    .split("\n")
    .filter((l) => /^(FROM|COPY|RUN|USER|CMD|HEALTHCHECK|ENV|WORKDIR|EXPOSE)\b/.test(l));
  console.log(indent(lines.join("\n")));
  const firstSource = lines.findIndex((l) => l.startsWith("COPY . ."));
  const install = lines.findIndex((l) => /npm ci/.test(l));
  console.log(
    `→ editing source code changes only layers from "COPY . ." (instruction ${firstSource + 1}) on; "npm ci" (instruction ${install + 1}) stays cached`,
  );
  console.log(
    "  until a package.json or the lockfile changes, because only those were copied before it. CMD in exec form (JSON array)",
  );
  console.log(
    "  makes node PID 1 directly, so SIGTERM reaches the server (which must handle it: topic 26 §24).",
  );
}
