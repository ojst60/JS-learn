// §17 npm in depth, offline: the lockfile, semver ranges, `npm ci` against a drifted lockfile, peer-dependency
// conflicts, and npm 11's install-script policy (allowScripts). Packages are local folders, so no registry is needed.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import semver from "semver";
import { expect, indent, run, section, tempDir, topic } from "./lib/sh.mjs";

const npm = (args, cwd) =>
  run("npm", [...args, "--no-audit", "--no-fund", "--offline"], {
    cwd,
    env: { ...process.env, npm_config_update_notifier: "false" },
  });
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const firstLines = (text, re, n = 3) =>
  text
    .split("\n")
    .filter((l) => re.test(l))
    .slice(0, n);

section("17.1 Anatomy of package-lock.json (this topic's own)");
{
  const lock = JSON.parse(readFileSync(join(topic, "package-lock.json"), "utf8"));
  const entries = Object.entries(lock.packages);
  console.log(`lockfileVersion: ${lock.lockfileVersion}; ${entries.length} entries in "packages"`);
  console.log(`"" (the root): workspaces ${JSON.stringify(lock.packages[""].workspaces)}`);
  const link = entries.find(([, v]) => v.link);
  console.log(`workspace link: "${link[0]}" → ${JSON.stringify(link[1])}`);
  const semverEntry = lock.packages["node_modules/semver"];
  console.log(
    `"node_modules/semver": version ${semverEntry.version}, dev ${semverEntry.dev ?? false}`,
  );
  console.log(`  resolved:  ${semverEntry.resolved}`);
  console.log(
    `  integrity: ${semverEntry.integrity.slice(0, 40)}…  (SRI hash of the tarball, checked on every install)`,
  );
  const nested = entries.filter(([k]) => k.split("node_modules/").length > 2).length;
  console.log(
    `nested copies (a package needing a different version than the hoisted one): ${nested}`,
  );
}

section("17.2 semver ranges, evaluated");
{
  const versions = [
    "1.2.3",
    "1.2.9",
    "1.3.0",
    "1.3.0-beta.2",
    "1.4.0-beta.1",
    "2.0.0",
    "0.2.9",
    "0.3.0",
    "0.0.4",
  ];
  const ranges = [
    "^1.2.3",
    "~1.2.3",
    "1.2.x",
    "1.2.3 - 1.4",
    "^1.3.0-beta.1",
    "^0.2.3",
    "^0.0.3",
    ">=1.2.3 <2",
  ];
  console.log(`  ${"range".padEnd(15)}${versions.map((v) => v.padEnd(13)).join("")}`);
  for (const r of ranges)
    console.log(
      `  ${r.padEnd(15)}${versions.map((v) => (semver.satisfies(v, r) ? "✓" : "·").padEnd(13)).join("")}`,
    );
  console.log(
    `maxSatisfying(${JSON.stringify(versions)}, "^1.2.3") → ${semver.maxSatisfying(versions, "^1.2.3")}`,
  );
  console.log(
    `includePrerelease: satisfies("1.4.0-beta.1", "^1.2.3", { includePrerelease: true }) → ${semver.satisfies("1.4.0-beta.1", "^1.2.3", { includePrerelease: true })}`,
  );
}

// Local packages used by the next sections.
const root = tempDir("npm");
const pkg = (name, json) => {
  mkdirSync(join(root, name), { recursive: true });
  writeJson(join(root, name, "package.json"), { name, version: "1.0.0", ...json });
};
pkg("lib-a", {});
pkg("lib-b", {});
pkg("host-v1", { name: "host", version: "1.0.0" });
pkg("host-v2", { name: "host", version: "2.0.0" });
pkg("plugin", { peerDependencies: { host: "^1.0.0" } });
pkg("scripted", {
  scripts: { postinstall: "node -e \"require('fs').writeFileSync('ran.txt','yes')\"" },
});

section("17.3 npm ci refuses a lockfile that no longer matches package.json");
{
  const app = join(root, "app-ci");
  mkdirSync(app);
  writeJson(join(app, "package.json"), {
    name: "app-ci",
    version: "1.0.0",
    dependencies: { "lib-a": "file:../lib-a" },
  });
  const install = npm(["install"], app);
  console.log(
    `npm install → exit ${install.status}; package-lock.json written: ${existsSync(join(app, "package-lock.json"))}`,
  );
  const manifest = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  manifest.dependencies["lib-b"] = "file:../lib-b"; // someone edited package.json but did not commit a new lock
  writeJson(join(app, "package.json"), manifest);
  const ci = npm(["ci"], app);
  console.log(`npm ci after editing package.json → exit ${ci.status}`);
  console.log(indent(firstLines(ci.out, /npm error|in sync|Missing/, 4).join("\n")));
  expect(ci.status !== 0, "npm ci fails on a drifted lockfile");
}

section("17.4 a peer-dependency conflict (ERESOLVE)");
{
  // Tarballs, not folders: npm symlinks folder dependencies and does not resolve their peers like registry packages.
  const tarball = (dir) =>
    run("npm", ["pack", "--pack-destination", root], { cwd: join(root, dir) })
      .stdout.trim()
      .split("\n")
      .at(-1);
  const host2 = tarball("host-v2");
  const plugin = tarball("plugin");
  const app = join(root, "app-peer");
  mkdirSync(app);
  writeJson(join(app, "package.json"), {
    name: "app-peer",
    version: "1.0.0",
    dependencies: { host: `file:../${host2}`, plugin: `file:../${plugin}` },
  });
  const strict = npm(["install"], app);
  console.log(`npm install (host 2.0.0 + a plugin that wants host ^1.0.0) → exit ${strict.status}`);
  console.log(
    indent(
      firstLines(strict.out, /ERESOLVE|Found:|Could not resolve|peer host|from plugin/, 7).join(
        "\n",
      ),
    ),
  );
  const legacy = npm(["install", "--legacy-peer-deps"], app);
  console.log(
    `npm install --legacy-peer-deps → exit ${legacy.status}: installs anyway and leaves the mismatch for you to find at run time`,
  );
  expect(
    strict.status !== 0 && legacy.status === 0,
    "strict peer resolution fails, legacy mode installs",
  );
}

section("17.5 npm 11: install scripts and the allowScripts policy");
{
  const app = join(root, "app-scripts");
  mkdirSync(app);
  const manifest = {
    name: "app-scripts",
    version: "1.0.0",
    dependencies: { scripted: "file:../scripted" },
  };
  const marker = join(root, "scripted", "ran.txt");
  const attempt = (label, args = [], allowScripts) => {
    rmSync(marker, { force: true });
    rmSync(join(app, "node_modules"), { recursive: true, force: true });
    rmSync(join(app, "package-lock.json"), { force: true });
    writeJson(join(app, "package.json"), allowScripts ? { ...manifest, allowScripts } : manifest);
    const r = npm(["install", ...args], app);
    const note =
      firstLines(r.out, /allowScripts|install-scripts|EALLOWSCRIPTS|not allowed|blocked/, 1)[0] ??
      "(no notice)";
    console.log(
      `${label.padEnd(44)} exit ${r.status}, postinstall ran: ${existsSync(marker)}  ${note.replace(/^npm (warn|error) /, "")}`,
    );
    return existsSync(marker);
  };
  console.log(`npm ${run("npm", ["--version"]).stdout.trim()}:`);
  const ranByDefault = attempt("default (no allowScripts entry)");
  attempt("--strict-allow-scripts", ["--strict-allow-scripts"]);
  attempt('allowScripts: { "file:../../scripted": false }', [], { "file:../../scripted": false });
  attempt('allowScripts: { "file:../../scripted": true }', [], { "file:../../scripted": true });
  attempt("--ignore-scripts", ["--ignore-scripts"]);
  expect(
    ranByDefault,
    "npm 11.19 still runs unreviewed install scripts by default (with a warning)",
  );
  console.log(
    "(`npm install-scripts approve|deny <pkg>` writes these entries. Its help page says unreviewed scripts are blocked by default;\n this version runs them with a warning unless strict-allow-scripts is set, as its config definitions say.)",
  );
}
