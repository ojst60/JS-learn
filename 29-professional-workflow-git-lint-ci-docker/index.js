// =====================================================================
// 29. PROFESSIONAL WORKFLOW — runner
// Run:  node 29-professional-workflow-git-lint-ci-docker/index.js
// 1) ESLint flat config on a bad file and on the repo   2) Prettier   3) workspaces + Turborepo caching
// 4) git hooks (lint-staged, Conventional Commits) in a throwaway repo   5) CI YAML   6) Dockerfile   7) semver
// =====================================================================
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "eslint"))) {
  console.log(
    `Dependencies are not installed yet. Run:\n\n    cd ${here}\n    npm install\n\nthen run this file again.`,
  );
  process.exit(1);
}
const require = createRequire(import.meta.url);
const banner = (t) => console.log(`\n${"#".repeat(70)}\n# ${t}\n${"#".repeat(70)}`);
const env = { ...process.env, TURBO_TELEMETRY_DISABLED: "1", FORCE_COLOR: "0", NO_COLOR: "1" };

function sh(cmd, args, { cwd = here, expect = 0, show = true, input } = {}) {
  console.log(`\n$ ${cmd} ${args.join(" ")}`);
  const res = spawnSync(cmd, args, { cwd, encoding: "utf8", env, input });
  const out = (res.stdout + res.stderr).trim();
  if (show && out)
    console.log(
      out
        .split("\n")
        .map((l) => "  " + l)
        .join("\n"),
    );
  const ok = expect === "any" || res.status === expect;
  console.log(
    `→ exit ${res.status}${expect !== "any" ? ` (expected ${expect}) ${ok ? "✔" : "✘"}` : ""}`,
  );
  if (!ok) process.exitCode = 1;
  return { ...res, out, ok };
}
const npx = (bin) => join(here, "node_modules", ".bin", bin);

// ---------------------------------------------------------------------
banner("1. ESLint flat config: what the plugins catch");
sh(npx("eslint"), ["fixtures/bad.jsx"], { expect: 1 });
console.log("\nand the real code of this repo is clean:");
sh(npx("eslint"), [".", "--ignore-pattern", "fixtures"]);
sh(npx("tsc"), ["-p", "tsconfig.json", "--noEmit"]);

// ---------------------------------------------------------------------
banner("2. Prettier: formatting is not a code-review topic");
{
  const prettier = require("prettier");
  const file = join(here, "fixtures/unformatted.js");
  const source = readFileSync(file, "utf8");
  const options = { ...(await prettier.resolveConfig(file)), filepath: file };
  console.log(`prettier.check(unformatted.js) → ${await prettier.check(source, options)}`);
  console.log("\nformatted output:");
  console.log(
    (await prettier.format(source, options))
      .split("\n")
      .map((l) => "  " + l)
      .join("\n"),
  );
  sh(npx("prettier"), ["--check", "."]);
}

// ---------------------------------------------------------------------
banner("3. Workspaces and Turborepo");
{
  const link = join(here, "node_modules/@demo/format");
  console.log(
    `node_modules/@demo/format is a symlink? ${lstatSync(link).isSymbolicLink()} → ${readlinkSync(link)}`,
  );
  console.log(
    "(the app imports the library by name; edits in packages/format are visible immediately, no publish)",
  );
  sh("npm", ["pack", "--dry-run"], { cwd: join(here, "packages/format") });
  console.log(
    "↑ `files` in package.json decided what a publish would ship: src/ without the tests.",
  );

  for (const d of ["apps/web/dist", ".turbo", "apps/web/.turbo", "packages/format/.turbo"])
    rmSync(join(here, d), { recursive: true, force: true });
  console.log("\nfirst run (cold cache):");
  const first = sh(npx("turbo"), ["run", "build", "test", "--output-logs=new-only"], {
    show: false,
  });
  console.log(
    first.out
      .split("\n")
      .filter((l) => /Tasks:|Cached:|Time:|cache miss|cache hit|FULL TURBO|error/i.test(l))
      .map((l) => "  " + l.trim())
      .join("\n"),
  );
  console.log("\nsecond run (nothing changed):");
  const second = sh(npx("turbo"), ["run", "build", "test", "--output-logs=new-only"], {
    show: false,
  });
  console.log(
    second.out
      .split("\n")
      .filter((l) => /Tasks:|Cached:|Time:|cache miss|cache hit|FULL TURBO|error/i.test(l))
      .map((l) => "  " + l.trim())
      .join("\n"),
  );
  console.log(`\nsecond run fully cached (FULL TURBO)? ${/FULL TURBO/.test(second.out)}`);
  if (!/FULL TURBO/.test(second.out)) process.exitCode = 1;
}

// ---------------------------------------------------------------------
banner("4. Git hooks: lint-staged + Conventional Commits, in a throwaway repository");
{
  const gitDir = join(here, ".git");
  const hadGit = existsSync(gitDir);
  const badCopy = join(here, "apps/web/src/bad.jsx");
  const goodFile = join(here, "apps/web/src/greeting.js");
  if (hadGit) {
    console.log(
      "A .git folder already exists here; skipping the hooks demo so nothing of yours is touched.",
    );
  } else {
    const git = (args, opts = {}) => sh("git", ["-c", "commit.gpgsign=false", ...args], opts);
    try {
      git(["init", "-q", "-b", "main"]);
      git(["config", "user.name", "Learner"], { show: false });
      git(["config", "user.email", "learner@example.com"], { show: false });
      git(["config", "core.hooksPath", ".husky"]); // exactly what `husky` does on `npm install` via the prepare script
      for (const h of ["pre-commit", "commit-msg"]) chmodSync(join(here, ".husky", h), 0o755);

      console.log(
        "\n(a) the initial commit passes: lint-staged lints and formats every staged file",
      );
      git(["add", "-A", "--", ".", ":!fixtures"], { show: false });
      git(["commit", "-q", "-m", "chore: initial import"], { expect: 0 });

      console.log("\n(b) a commit containing the bad file is rejected by the pre-commit hook");
      copyFileSync(join(here, "fixtures/bad.jsx"), badCopy);
      git(["add", "apps/web/src/bad.jsx"], { show: false });
      git(["commit", "-q", "-m", "feat(web): add avatar"], { expect: 1 });
      git(["rm", "-q", "-f", "--cached", "apps/web/src/bad.jsx"], { show: false });
      rmSync(badCopy, { force: true });

      console.log(
        "\n(c) a clean file with a non-conventional message is rejected by the commit-msg hook",
      );
      writeFileSync(goodFile, "export const greeting = (name) => `Hello, ${name}`;\n");
      git(["add", "apps/web/src/greeting.js"], { show: false });
      git(["commit", "-q", "-m", "Added greeting"], { expect: 1 });

      console.log("\n(d) the same change with a conventional message is accepted");
      git(["commit", "-q", "-m", "feat(web): add greeting helper"], { expect: 0 });
      git(["log", "--oneline", "--decorate"]);
      git(["status", "--short"]);
    } finally {
      rmSync(gitDir, { recursive: true, force: true });
      rmSync(badCopy, { force: true });
      rmSync(goodFile, { force: true });
      console.log("\n(throwaway .git removed; files restored)");
    }
  }
}

// ---------------------------------------------------------------------
banner("5. CI definitions: parse the YAML and list what runs");
{
  const YAML = require("yaml");
  const gh = YAML.parse(readFileSync(join(here, ".github/workflows/ci.yml"), "utf8"));
  console.log(
    `GitHub Actions "${gh.name}": triggers ${Object.keys(gh.on).join(", ")}; permissions ${JSON.stringify(gh.permissions)}`,
  );
  for (const [id, job] of Object.entries(gh.jobs)) {
    const steps = job.steps.map((s) => s.uses ?? s.run).join(" | ");
    console.log(
      `  job ${id}${job.needs ? ` (needs ${job.needs})` : ""}${job.strategy ? ` matrix node ${JSON.stringify(job.strategy.matrix.node)}` : ""}:\n    ${steps}`,
    );
  }
  const az = YAML.parse(readFileSync(join(here, "azure-pipelines.yml"), "utf8"));
  console.log(
    `\nAzure Pipelines: trigger ${JSON.stringify(az.trigger.branches.include)}, pool ${az.pool.vmImage}, ${az.stages.length} stages`,
  );
  for (const stage of az.stages) {
    const jobs = stage.jobs
      .map((j) => j.job ?? `deployment:${j.deployment}→${j.environment}`)
      .join(", ");
    console.log(
      `  stage ${stage.stage}${stage.dependsOn ? ` (after ${stage.dependsOn})` : ""}${stage.condition ? ` if ${stage.condition}` : ""}: ${jobs}`,
    );
  }
}

// ---------------------------------------------------------------------
banner("6. Dockerfile: multi-stage checks (docker itself is optional here)");
{
  const df = readFileSync(join(here, "Dockerfile"), "utf8");
  const stages = [...df.matchAll(/^FROM\s+(\S+)(?:\s+AS\s+(\S+))?/gim)].map((m) => m[2] ?? m[1]);
  const checks = {
    "multi-stage (deps → build → runtime)": stages.length >= 3,
    "manifests copied before source (layer cache)":
      df.indexOf("COPY package.json") < df.indexOf("COPY . ."),
    "npm ci (lockfile) not npm install": /npm ci/.test(df) && !/npm install/.test(df),
    "runtime runs as non-root": /^USER node/m.test(df),
    "runtime copies only build output": /COPY --from=build .*dist/.test(df),
    "HEALTHCHECK defined": /^HEALTHCHECK/m.test(df),
    ".dockerignore excludes node_modules and .git":
      /node_modules/.test(readFileSync(join(here, ".dockerignore"), "utf8")) &&
      /\.git/.test(readFileSync(join(here, ".dockerignore"), "utf8")),
  };
  console.log(`stages: ${stages.join(" → ")}`);
  for (const [label, ok] of Object.entries(checks)) {
    console.log(`  ${ok ? "✔" : "✘"} ${label}`);
    if (!ok) process.exitCode = 1;
  }
  const docker = spawnSync("docker", ["--version"], { encoding: "utf8" });
  console.log(
    docker.status === 0
      ? `\n${docker.stdout.trim()} — build with: docker build -t demo-web . && docker run -p 3000:3000 demo-web`
      : "\ndocker is not installed on this machine; the Dockerfile is still reviewed above. Install Docker Desktop or OrbStack to build it.",
  );
}

// ---------------------------------------------------------------------
banner("7. Semver: what ^ and ~ really allow");
{
  const semver = require("semver");
  const rows = [
    ["^1.2.3", ["1.2.4", "1.9.0", "2.0.0"]],
    ["~1.2.3", ["1.2.9", "1.3.0"]],
    ["^0.2.3", ["0.2.9", "0.3.0"]], // 0.x: ^ only allows patch changes
    ["^0.0.3", ["0.0.4"]],
    [">=18 <19", ["18.3.1", "19.0.0"]],
    ["^1.0.0", ["1.1.0-beta.1"]], // prereleases are excluded unless the range mentions one
  ];
  for (const [range, versions] of rows) {
    console.log(
      `  ${range.padEnd(10)} ${versions.map((v) => `${v}:${semver.satisfies(v, range) ? "yes" : "no "}`).join("  ")}`,
    );
  }
  console.log(
    `  bump: 1.2.3 → patch ${semver.inc("1.2.3", "patch")} · minor ${semver.inc("1.2.3", "minor")} · major ${semver.inc("1.2.3", "major")} · premajor ${semver.inc("1.2.3", "premajor", "beta")}`,
  );
  console.log(
    `  order: ${["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-beta", "1.0.0-rc.1", "1.0.0"].sort(semver.compare).join(" < ")}`,
  );
}

// ---------------------------------------------------------------------
// Expert labs (README §15–§21). Each lab works in throwaway directories (or restores what it touches) and
// exits 1 if one of its expectations fails.
banner(
  "8. Expert labs: git internals, history, npm, ESLint, Turborepo, CI, Docker (README §15–§21)",
);
for (const lab of [
  "git-objects",
  "git-history",
  "npm-internals",
  "eslint-deep",
  "turbo-ci-docker",
]) {
  sh(process.execPath, [join("deep", `${lab}.mjs`)]);
}

console.log(
  `\nDone. ${process.exitCode ? "Some checks FAILED (see ✘ above)." : "All sections passed."}`,
);
