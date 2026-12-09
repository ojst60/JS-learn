// §16 History: merge vs rebase vs squash graphs, the reflog after reset --hard, a dropped stash,
// cherry-pick and patch-id, conflict styles, rerere, fixup/autosquash, bisect run, pickaxe, blame ignore-revs.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, indent, makeGit, section, setClock, tempDir } from "./lib/sh.mjs";

const graph = (git) =>
  indent(git(["log", "--graph", "--all", "--format=%h %s%d"]).stdout.replace(/ +$/gm, ""));

// A base repository: main moves on while feature/rename is developed.
// setClock() first: every base repository gets the same commit ids, so the graphs are comparable.
function makeBase(label) {
  setClock();
  const dir = tempDir(label);
  const git = makeGit(dir);
  git(["init", "-q", "-b", "main"]);
  writeFileSync(join(dir, "cart.js"), "const total = subtotal + delivery;\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "feat: cart total"]);
  git(["switch", "-q", "-c", "feature/rename"]);
  writeFileSync(join(dir, "notes.md"), "rename delivery to shipping\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "docs: plan the rename"]);
  writeFileSync(join(dir, "shipping.js"), "export const shipping = 4.99;\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "feat: shipping constant"]);
  git(["switch", "-q", "main"]);
  writeFileSync(join(dir, "README.md"), "# shop\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "docs: readme"]);
  return { dir, git };
}

section("16.1 The same branch integrated three ways");
{
  const { git } = makeBase("merge");
  git(["merge", "-q", "--no-ff", "-m", "Merge branch 'feature/rename'", "feature/rename"]);
  console.log("merge --no-ff (a merge commit with two parents):");
  console.log(graph(git));
}
{
  const { git } = makeBase("rebase");
  const old = git(["rev-parse", "--short", "feature/rename"]).stdout.trim();
  git(["rebase", "-q", "main", "feature/rename"]);
  const now = git(["rev-parse", "--short", "feature/rename"]).stdout.trim();
  git(["switch", "-q", "main"]);
  git(["merge", "-q", "--ff-only", "feature/rename"]);
  console.log(`rebase onto main, then fast-forward (tip of the branch was ${old}, now ${now}):`);
  console.log(graph(git));
}
{
  const { git } = makeBase("squash");
  git(["merge", "-q", "--squash", "feature/rename"]);
  git(["commit", "-q", "-m", "feat: rename delivery to shipping (#42)"]);
  console.log("merge --squash (one new commit; the branch's commits are not ancestors of main):");
  console.log(graph(git));
  const del = git(["branch", "-d", "feature/rename"]);
  console.log(`git branch -d feature/rename → exit ${del.status}`);
  console.log(indent(del.out));
}

section("16.2 reset --hard is undoable through the reflog");
{
  const dir = tempDir("reflog");
  const git = makeGit(dir);
  git(["init", "-q", "-b", "main"]);
  for (const n of [1, 2, 3]) {
    writeFileSync(join(dir, "work.txt"), `step ${n}\n`);
    git(["add", "."]);
    git(["commit", "-q", "-m", `step ${n}`]);
  }
  git(["reset", "-q", "--hard", "HEAD~2"]);
  console.log("after git reset --hard HEAD~2, git log --oneline:");
  console.log(indent(git(["log", "--oneline"]).stdout));
  console.log("git reflog:");
  console.log(indent(git(["reflog"]).stdout));
  git(["branch", "rescue", "HEAD@{1}"]);
  console.log("git branch rescue HEAD@{1}; git log --oneline rescue:");
  console.log(indent(git(["log", "--oneline", "rescue"]).stdout));
  expect(git(["log", "--oneline", "rescue"]).stdout.includes("step 3"), "rescue branch has step 3");

  section("16.3 A dropped stash is a dangling commit");
  writeFileSync(join(dir, "work.txt"), "half-done idea\n");
  git(["stash", "push", "-q", "-m", "wip: idea"]);
  const drop = git(["stash", "drop"]);
  console.log(`git stash drop → ${drop.out}`);
  const dangling = git(["fsck", "--no-reflogs", "--unreachable"])
    .stdout.split("\n")
    .filter((l) => l.startsWith("unreachable commit"));
  console.log("git fsck --no-reflogs --unreachable (commits only), with each commit's subject:");
  for (const line of dangling) {
    const sha = line.split(" ")[2];
    console.log(`  ${line}  "${git(["log", "-1", "--format=%s", sha]).stdout.trim()}"`);
  }
  const stashSha = drop.out.match(/\(([0-9a-f]+)\)/)[1];
  git(["stash", "apply", "-q", stashSha]);
  console.log(
    `git stash apply ${stashSha.slice(0, 7)} → work.txt: ${JSON.stringify(readFileSync(join(dir, "work.txt"), "utf8"))}`,
  );
}

section("16.4 cherry-pick copies a change; patch-id recognises it");
{
  const { git } = makeBase("cherry");
  const pick = git(["rev-parse", "feature/rename~0"]).stdout.trim(); // "feat: shipping constant"
  git(["cherry-pick", pick]);
  const copy = git(["rev-parse", "HEAD"]).stdout.trim();
  const pid = (sha) =>
    git(["patch-id", "--stable"], { input: git(["show", sha]).stdout }).stdout.split(" ")[0];
  console.log(`original ${pick.slice(0, 7)} patch-id ${pid(pick).slice(0, 12)}…`);
  console.log(
    `copy     ${copy.slice(0, 7)} patch-id ${pid(copy).slice(0, 12)}…  (new commit id, same patch)`,
  );
  console.log(
    "git cherry -v main feature/rename   (+ = not in main yet, - = an equivalent change is there):",
  );
  console.log(indent(git(["cherry", "-v", "main", "feature/rename"]).stdout));
  const rb = git(["rebase", "main", "feature/rename"]);
  console.log(`git rebase main feature/rename → exit ${rb.status}`);
  console.log(indent(rb.out));
  console.log(
    `commits on the rebased branch that main lacks: ${git(["log", "--format=%s", "main..feature/rename"]).stdout.trim()}`,
  );
}

section("16.5 Conflict markers: merge, diff3, zdiff3");
const SAME = "// totals include sales tax";
function conflictRepo(label) {
  const dir = tempDir(label);
  const git = makeGit(dir);
  git(["init", "-q", "-b", "main"]);
  writeFileSync(join(dir, "cart.js"), "const fee = 0;\nconst total = subtotal + fee;\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "base"]);
  // both sides add the same comment line, then change the total differently
  git(["switch", "-q", "-c", "feature/rename"]);
  writeFileSync(
    join(dir, "cart.js"),
    `const fee = 0;\n${SAME}\nconst total = subtotal + shipping;\n`,
  );
  git(["commit", "-q", "-am", "use shipping"]);
  git(["switch", "-q", "main"]);
  writeFileSync(
    join(dir, "cart.js"),
    `const fee = 0;\n${SAME}\nconst total = subtotal + delivery;\n`,
  );
  git(["commit", "-q", "-am", "use delivery"]);
  return { dir, git };
}
for (const style of ["merge", "diff3", "zdiff3"]) {
  const { dir, git } = conflictRepo(`conflict-${style}`);
  const res = git(["-c", `merge.conflictStyle=${style}`, "merge", "feature/rename"]);
  console.log(`merge.conflictStyle=${style} → exit ${res.status}; cart.js now contains:`);
  console.log(indent(readFileSync(join(dir, "cart.js"), "utf8"), "    "));
}

section("16.6 rerere: resolve a conflict once, reuse the resolution");
{
  const resolved = `const fee = 0;\n${SAME}\nconst total = subtotal + shipping;\n`;
  const { dir, git } = conflictRepo("rerere");
  git(["config", "rerere.enabled", "true"]);
  const pick = (text, re) =>
    indent(
      text
        .split("\n")
        .filter((l) => re.test(l))
        .join("\n"),
    );
  const first = git(["merge", "feature/rename"]);
  console.log(`first merge → exit ${first.status}`);
  console.log(pick(first.out, /rerere|Recorded|CONFLICT/));
  writeFileSync(join(dir, "cart.js"), resolved);
  git(["add", "cart.js"]);
  const done = git(["commit", "-q", "--no-edit"]);
  console.log("resolved by hand, git add, git commit →");
  console.log(indent(done.out));
  git(["reset", "-q", "--hard", "HEAD~1"]); // undo the merge, as if redoing it after a rebase
  const again = git(["merge", "feature/rename"]);
  console.log(`the same merge again → exit ${again.status}`);
  console.log(pick(again.out, /rerere|Resolved|CONFLICT|Automatic/));
  console.log(
    `cart.js equals the earlier resolution? ${readFileSync(join(dir, "cart.js"), "utf8") === resolved}`,
  );
  console.log(
    `unmerged paths still waiting for git add: ${git(["diff", "--name-only", "--diff-filter=U"]).stdout.trim() || "none"}`,
  );
  git(["merge", "--abort"]);
  const auto = git(["-c", "rerere.autoUpdate=true", "merge", "feature/rename"]);
  console.log(`with rerere.autoUpdate=true → exit ${auto.status}`);
  console.log(pick(auto.out, /rerere|Resolved|Staged|CONFLICT/));
  console.log(
    `unmerged paths: ${git(["diff", "--name-only", "--diff-filter=U"]).stdout.trim() || "none"}`,
  );
}

section("16.7 fixup! commits folded by --autosquash");
{
  const dir = tempDir("fixup");
  const git = makeGit(dir);
  git(["init", "-q", "-b", "main"]);
  writeFileSync(join(dir, "a.txt"), "a\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "chore: start"]);
  writeFileSync(join(dir, "price.js"), "export const price = 10\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "feat: price"]);
  const target = git(["rev-parse", "HEAD"]).stdout.trim();
  writeFileSync(join(dir, "total.js"), "export const total = 12;\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "feat: total"]);
  writeFileSync(join(dir, "price.js"), "export const price = 10;\n");
  git(["commit", "-q", "-a", `--fixup=${target}`]);
  console.log("before: git log --oneline");
  console.log(indent(git(["log", "--oneline"]).stdout));
  // GIT_EDITOR=true accepts the todo list unchanged, so this interactive rebase runs unattended
  const rb = git(["rebase", "-q", "-i", "--autosquash", "HEAD~3"]);
  console.log(`git rebase -i --autosquash HEAD~3 → exit ${rb.status}; after:`);
  console.log(indent(git(["log", "--oneline"]).stdout));
  console.log(
    `price.js in "feat: price": ${JSON.stringify(git(["show", "HEAD~1:price.js"]).stdout)}`,
  );
}

section("16.8 git bisect run finds the commit that broke a test");
// 40 commits; commit 27 changes the tax rate from 1.2 to 1.02. One commit cannot be tested at all (its check exits 125).
function bisect(untestable) {
  setClock();
  const dir = tempDir(`bisect-${untestable}`);
  const repo = join(dir, "repo");
  const git = makeGit(dir);
  git(["init", "-q", "-b", "main", "repo"]);
  const counter = join(dir, "runs.log");
  writeFileSync(counter, "");
  // The check lives outside the repository so every checkout runs the same script.
  // exit 0 = good, 1 = bad, 125 = cannot test this commit (skip)
  writeFileSync(
    join(dir, "check.mjs"),
    `import { appendFileSync, readFileSync } from "node:fs";
appendFileSync(${JSON.stringify(counter)}, "run\\n");
if (readFileSync("price.js", "utf8").includes("BROKEN BUILD")) process.exit(125);
const { addVat } = await import(new URL("price.js", "file://" + process.cwd() + "/"));
process.exit(addVat(100) === 120 ? 0 : 1);
`,
  );
  const subjects = new Map();
  for (let n = 1; n <= 40; n++) {
    const vat = n >= 27 ? "1.02" : "1.2";
    const extra = n === untestable ? "// BROKEN BUILD\n" : "";
    writeFileSync(
      join(repo, "price.js"),
      `${extra}export const addVat = (net) => Math.round(net * ${vat});\n// change ${n}\n`,
    );
    git(["add", "."], { cwd: repo });
    git(["commit", "-q", "-m", `change ${n}`], { cwd: repo });
    subjects.set(git(["rev-parse", "HEAD"], { cwd: repo }).stdout.trim(), `change ${n}`);
  }
  const start = git(["bisect", "start", "HEAD", "HEAD~39"], { cwd: repo });
  const res = git(["bisect", "run", "node", join(dir, "check.mjs")], { cwd: repo });
  const named = (text) =>
    text
      .split("\n")
      .filter((l) => !/^running|^bisect found|^ |^Author|^Date|^commit |^$/.test(l))
      .map((l) =>
        l
          .replace(/^\[([0-9a-f]{40})\] .*/, (m, sha) => `testing ${subjects.get(sha)}`)
          .replace(/^([0-9a-f]{40})/, (m, sha) => `${sha.slice(0, 7)} (${subjects.get(sha)})`),
      );
  console.log(`untestable commit: change ${untestable}`);
  console.log(indent([...named(start.out), ...named(res.out)].join("\n"), "    "));
  const runs = readFileSync(counter, "utf8").trim().split("\n").length;
  console.log(
    `    → git bisect run exit ${res.status}; the check ran ${runs} times for 40 commits`,
  );
  git(["bisect", "reset", "-q"], { cwd: repo });
}
bisect(20);
bisect(26);

section("16.9 Pickaxe: which commits added or removed a string");
{
  const { git } = makeBase("pickaxe");
  git(["merge", "-q", "--no-ff", "-m", "merge rename", "feature/rename"]);
  console.log("git log -S shipping --oneline --all");
  console.log(indent(git(["log", "-S", "shipping", "--oneline", "--all"]).stdout));
}

section("16.10 blame through a formatting commit");
{
  const dir = tempDir("blame");
  const ada = makeGit(dir, { name: "Ada", email: "ada@example.com" });
  const bot = makeGit(dir, { name: "Format Bot", email: "bot@example.com" });
  ada(["init", "-q", "-b", "main"]);
  writeFileSync(join(dir, "total.js"), "function total(a,b){\nreturn a+b}\n");
  ada(["add", "."]);
  ada(["commit", "-q", "-m", "feat: total"]);
  writeFileSync(join(dir, "total.js"), "function total(a, b) {\n  return a + b;\n}\n");
  bot(["commit", "-q", "-am", "style: run prettier on everything"]);
  const fmt = bot(["rev-parse", "HEAD"]).stdout.trim();
  writeFileSync(join(dir, ".git-blame-ignore-revs"), `# prettier everywhere\n${fmt}\n`);
  const blame = (args) =>
    ada(["blame", "--date=short", ...args, "total.js"]).stdout.replace(
      /\(([^)]*?)\s+\d{4}-\d\d-\d\d\s+(\d+)\)/g,
      "($1 $2)",
    );
  console.log("git blame total.js");
  console.log(indent(blame([])));
  console.log("git blame --ignore-revs-file .git-blame-ignore-revs total.js");
  console.log(indent(blame(["--ignore-revs-file", ".git-blame-ignore-revs"])));
}
