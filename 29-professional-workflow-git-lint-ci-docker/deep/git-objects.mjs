// §15 Git's object database, by hand: content addressing, loose objects, trees and commits built with
// plumbing, refs and HEAD, packfiles and deltas, packed-refs, SHA-256 repositories.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { expect, indent, makeGit, section, tempDir } from "./lib/sh.mjs";

const repo = tempDir("objects");
const git = makeGit(repo);
const out = (args) => git(args).stdout.trim();
git(["init", "-q", "-b", "main"]);

section("15.1 An object id is the SHA-1 of a header plus the content");
writeFileSync(join(repo, "hello.txt"), "hello\n");
const fromGit = out(["hash-object", "hello.txt"]);
const fromNode = createHash("sha1").update("blob 6\0hello\n").digest("hex");
console.log(`git hash-object hello.txt            → ${fromGit}`);
console.log(`sha1("blob 6\\0hello\\n") in Node      → ${fromNode}`);
console.log(
  `sha1("hello\\n") without the header   → ${createHash("sha1").update("hello\n").digest("hex")}`,
);
expect(fromGit === fromNode, "git's blob id equals sha1 of 'blob <size>\\0<content>'");

out(["hash-object", "-w", "hello.txt"]);
const objectFile = join(repo, ".git", "objects", fromGit.slice(0, 2), fromGit.slice(2));
const raw = inflateSync(readFileSync(objectFile));
console.log(`stored at .git/objects/${fromGit.slice(0, 2)}/${fromGit.slice(2)}`);
console.log(
  `file is ${statSync(objectFile).size} bytes of zlib; inflated: ${JSON.stringify(raw.toString("latin1"))}`,
);

section("15.2 Identical content is stored once");
writeFileSync(join(repo, "copy.txt"), "hello\n");
git(["add", "hello.txt", "copy.txt"]);
console.log(indent(out(["ls-files", "--stage"])));
const blobs = out(["cat-file", "--batch-all-objects", "--batch-check"]);
console.log(`objects in the database: ${blobs.split("\n").length} → ${blobs}`);

section("15.3 A commit points at a tree; a tree points at blobs");
git(["commit", "-q", "-m", "first"]);
console.log(`git cat-file -t HEAD → ${out(["cat-file", "-t", "HEAD"])}`);
console.log("git cat-file -p HEAD");
console.log(indent(out(["cat-file", "-p", "HEAD"])));
console.log("git cat-file -p HEAD^{tree}");
console.log(indent(out(["cat-file", "-p", "HEAD^{tree}"])));
const headFile = readFileSync(join(repo, ".git", "HEAD"), "utf8");
const branchFile = join(repo, ".git", "refs", "heads", "main");
console.log(`.git/HEAD             = ${JSON.stringify(headFile)}`);
console.log(
  `.git/refs/heads/main  = ${JSON.stringify(readFileSync(branchFile, "utf8"))} (${statSync(branchFile).size} bytes)`,
);

section("15.4 A commit made with plumbing only (no `git commit`)");
const blob = git(["hash-object", "-w", "--stdin"], { input: "made by hand\n" }).stdout.trim();
git(["update-index", "--add", "--cacheinfo", `100644,${blob},notes.txt`]);
const tree = out(["write-tree"]);
const commit = git(["commit-tree", tree, "-p", "HEAD", "-m", "made with plumbing"]).stdout.trim();
git(["update-ref", "refs/heads/main", commit]);
console.log(`hash-object -w --stdin → blob   ${blob}`);
console.log(`write-tree             → tree   ${tree}`);
console.log(`commit-tree -p HEAD    → commit ${commit}`);
console.log("git log --oneline");
console.log(indent(out(["log", "--oneline"])));
git(["checkout", "-q", "--", "notes.txt"]); // the index has it; materialise it in the working tree

section("15.5 Rewording a commit keeps its tree and changes its id");
const before = { commit: out(["rev-parse", "HEAD"]), tree: out(["rev-parse", "HEAD^{tree}"]) };
git(["commit", "-q", "--amend", "-m", "made with plumbing (reworded)"]);
const after = { commit: out(["rev-parse", "HEAD"]), tree: out(["rev-parse", "HEAD^{tree}"]) };
console.log(
  `tree   before ${before.tree}  after ${after.tree}  same: ${before.tree === after.tree}`,
);
console.log(
  `commit before ${before.commit}  after ${after.commit}  same: ${before.commit === after.commit}`,
);
console.log(
  `the old commit still exists: git cat-file -t ${before.commit.slice(0, 7)} → ${out(["cat-file", "-t", before.commit])}`,
);

section("15.6 Revision syntax, resolved");
for (const rev of ["HEAD", "HEAD~1", "HEAD^{tree}", "HEAD:hello.txt", ":hello.txt", "main@{1}"]) {
  console.log(`  ${rev.padEnd(16)} → ${out(["rev-parse", rev])}`);
}

section("15.7 Loose objects, then a packfile with deltas");
// a 29 KB file changed one line at a time: 20 full copies as loose objects, mostly deltas once packed
const lines = Array.from(
  { length: 800 },
  (_, i) => `line ${String(i).padStart(3, "0")}: the quick brown fox jumps`,
);
for (let v = 1; v <= 20; v++) {
  lines[v * 7] = `line ${v * 7}: edited in version ${v}`;
  writeFileSync(join(repo, "big.txt"), lines.join("\n") + "\n");
  git(["add", "big.txt"]);
  git(["commit", "-q", "-m", `big v${v}`]);
}
const counts = (text) =>
  Object.fromEntries(
    text
      .trim()
      .split("\n")
      .map((l) => l.split(": ")),
  );
const loose = counts(out(["count-objects", "-v"]));
const reflog = () => out(["reflog", "show", "--format=%h", "main"]).split("\n").filter(Boolean);
console.log(
  `before gc: ${loose.count} loose objects, ${loose.size} KiB on disk; packs: ${loose.packs}`,
);
console.log(
  `           main's reflog has ${reflog().length} entries; includes the reworded-away ${before.commit.slice(0, 7)}? ${reflog().includes(before.commit.slice(0, 7))}`,
);
git(["gc", "-q"]);
const packed = counts(out(["count-objects", "-v"]));
console.log(
  `after gc:  ${packed.count} loose objects; ${packed["in-pack"]} objects in ${packed.packs} pack, ${packed["size-pack"]} KiB`,
);
console.log(
  `           main's reflog has ${reflog().length} entries; includes ${before.commit.slice(0, 7)}? ${reflog().includes(before.commit.slice(0, 7))}`,
);
console.log(`           git fsck --unreachable → ${out(["fsck", "--unreachable"])}`);
const packDir = join(repo, ".git", "objects", "pack");
const idx = readdirSync(packDir).find((f) => f.endsWith(".idx"));
const verify = out(["verify-pack", "-v", join(packDir, idx)]).split("\n");
const bigBlobs = out(["rev-list", "--objects", "--all"])
  .split("\n")
  .filter((l) => l.endsWith(" big.txt"))
  .map((l) => l.split(" ")[0]);
const rows = verify
  .map((l) => l.trim().split(/\s+/))
  .filter((f) => bigBlobs.includes(f[0]))
  .map(([sha, type, size, sizeInPack, , depth, base]) => ({
    sha,
    type,
    size: Number(size),
    sizeInPack: Number(sizeInPack),
    depth,
    base,
  }));
const full = rows.filter((r) => !r.depth);
const deltas = rows.filter((r) => r.depth);
console.log(
  `the 20 versions of big.txt: ${full.length} stored whole (${full.map((r) => `${r.size} → ${r.sizeInPack} bytes`).join(", ")}), ${deltas.length} stored as deltas`,
);
const sizes = deltas.map((r) => r.sizeInPack).sort((a, b) => a - b);
const depths = [...new Set(deltas.map((r) => Number(r.depth)))].sort((a, b) => a - b);
console.log(
  `delta sizes in the pack: ${sizes[0]}–${sizes.at(-1)} bytes each; chain depths ${depths.join(",")}`,
);
console.log(indent(verify.filter((l) => /^chain length|^non delta/.test(l)).join("\n")));
expect(deltas.length > 0, "git gc stored some versions as deltas");

section("15.8 Refs get packed too");
console.log(`.git/refs/heads/main exists after gc? ${existsSync(branchFile)}`);
console.log(
  `.git/packed-refs:\n${indent(readFileSync(join(repo, ".git", "packed-refs"), "utf8"))}`,
);
writeFileSync(join(repo, "after-gc.txt"), "x\n");
git(["add", "after-gc.txt"]);
git(["commit", "-q", "-m", "after gc"]);
console.log(
  `after one more commit .git/refs/heads/main exists again? ${existsSync(branchFile)} (a loose ref wins over packed-refs)`,
);

section("15.9 SHA-256 repositories");
const repo256 = tempDir("sha256");
const git256 = makeGit(repo256);
git256(["init", "-q", "-b", "main", "--object-format=sha256"]);
writeFileSync(join(repo256, "hello.txt"), "hello\n");
const id256 = git256(["hash-object", "hello.txt"]).stdout.trim();
console.log(`object format: ${git256(["rev-parse", "--show-object-format"]).stdout.trim()}`);
console.log(`git hash-object hello.txt → ${id256} (${id256.length} hex digits)`);
console.log(
  `sha256("blob 6\\0hello\\n")  → ${createHash("sha256").update("blob 6\0hello\n").digest("hex")}`,
);
console.log(`git version: ${makeGit(repo)(["--version"]).stdout.trim()}`);
