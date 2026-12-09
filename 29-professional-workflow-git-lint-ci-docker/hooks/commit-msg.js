// §5 Conventional Commits: `type(scope)!: subject`. Machines read this (changelogs, semantic versioning,
// release notes); humans read it in `git log --oneline`. Exit code 1 aborts the commit.
import { readFileSync } from "node:fs";

const TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
];
// (?<!\.) rejects a trailing full stop, as the error message below promises; the expert pass found the
// first version accepted "feat: add thing." (README §20.2 compares this hook with commitlint).
const HEADER = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9-]+\\))?!?: [^A-Z].{0,71}(?<!\\.)$`);

const file = process.argv[2];
const header =
  readFileSync(file, "utf8")
    .split("\n")
    .find((line) => line && !line.startsWith("#")) ?? "";

if (!HEADER.test(header)) {
  console.error(
    `\n✖ commit message header does not follow Conventional Commits:\n    "${header}"\n`,
  );
  console.error(
    `  format:  <type>(<scope>)!: <subject>      subject in lower case, ≤ 72 chars, no trailing period`,
  );
  console.error(`  types:   ${TYPES.join(", ")}`);
  console.error(`  example: feat(web): add greeting endpoint\n`);
  process.exit(1);
}
