// Helpers shared by the topic 29 labs: run commands without throwing, make throwaway directories
// (deleted on exit), print sections, and a deterministic `git` (fixed identities and dates, no user config).
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const topic = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const bin = (name) => join(topic, "node_modules", ".bin", name);

const temps = new Map(); // real path → printable label
export function tempDir(label) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), `t29-${label}-`));
  temps.set(dir, `<${label}>`);
  return dir;
}
process.on("exit", () => {
  if (process.env.KEEP_TMP) return;
  for (const dir of temps.keys()) rmSync(dir, { recursive: true, force: true });
});

// Replace machine-specific paths so printed output reads the same on every run.
export function mask(text) {
  let out = String(text);
  for (const [dir, label] of temps) out = out.split(dir).join(label);
  return out.split(topic).join("<topic>");
}

export function section(title) {
  console.log(`\n── ${title} ${"─".repeat(Math.max(4, 74 - title.length))}`);
}

export const indent = (text, pad = "  ") =>
  mask(text)
    .trimEnd()
    .split("\n")
    .map((l) => pad + l)
    .join("\n");

// Run a command; never throws. `out` is stdout + stderr with temp paths masked.
export function run(cmd, args, { cwd, env, input, timeout = 120_000 } = {}) {
  const res = spawnSync(cmd, args, {
    cwd,
    env: env ?? process.env,
    input,
    encoding: "utf8",
    timeout,
    maxBuffer: 64 * 1024 * 1024,
  });
  const stdout = res.stdout ?? "";
  const stderr = res.stderr ?? "";
  return {
    status: res.status,
    stdout,
    stderr,
    out: dropProgress(mask(stdout + stderr)).trim(),
    error: res.error,
  };
}

// "Rebasing (1/1)\r      \rSuccessfully rebased…" → keep what a terminal would finally show.
export const dropProgress = (text) =>
  text
    .split("\n")
    .map(
      (line) =>
        line
          .split("\r")
          .map((s) => s.trimEnd())
          .filter(Boolean)
          .at(-1) ?? "",
    )
    .join("\n");

// Fail the lab (exit code 1) with a clear message when an expectation does not hold.
export function expect(condition, message) {
  if (!condition) {
    console.log(`✘ EXPECTATION FAILED: ${message}`);
    process.exitCode = 1;
  }
  return condition;
}

// ---------------------------------------------------------------------------------------------
// Deterministic git: no ~/.gitconfig or system config, English messages, fixed people, a clock
// that advances one minute per call so commit hashes are identical on every run.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")),
);
const gitBase = {
  ...cleanEnv,
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: "1",
  LC_ALL: "C",
  LANG: "C",
  GIT_TERMINAL_PROMPT: "0",
  GIT_EDITOR: "true",
  GIT_PAGER: "cat",
};
let clock = Date.parse("2026-01-05T09:00:00Z") / 1000;
// Rewind the clock: repositories built by the same calls after the same setClock() get identical ids.
export function setClock(iso = "2026-01-05T09:00:00Z") {
  clock = Date.parse(iso) / 1000;
}

export function makeGit(cwd, { name = "Ada", email = "ada@example.com" } = {}) {
  return function git(args, { cwd: dir = cwd, env = {}, input } = {}) {
    clock += 60;
    const date = `${clock} +0000`;
    return run("git", args, {
      cwd: dir,
      input,
      env: {
        ...gitBase,
        GIT_AUTHOR_NAME: name,
        GIT_AUTHOR_EMAIL: email,
        GIT_COMMITTER_NAME: name,
        GIT_COMMITTER_EMAIL: email,
        GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_DATE: date,
        ...env,
      },
    });
  };
}
