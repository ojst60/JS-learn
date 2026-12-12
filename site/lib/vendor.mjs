// Browser files the site ships from npm packages it does not otherwise need. Installing kokoro-js would pull in
// ~400 MB of Node-only dependencies (onnxruntime-node and friends) for one 2 MB file, so the build downloads the
// pinned package tarball once, checks it against the registry's integrity hash, and extracts only that file.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = new URL("..", import.meta.url).pathname;
const PACKAGES = {
  // Kokoro TTS for the audio reader's natural voice (Apache-2.0). Integrity: `npm view kokoro-js@1.2.1 dist.integrity`.
  "kokoro-js": {
    version: "1.2.1",
    integrity: "sha512-oq0HZJWis3t8lERkMJh84WLU86dpYD0EuBPtqYnLlQzyFP1OkyBRDcweAqCfhNOpltyN9j/azp1H6uuC47gShw==",
    files: ["package/dist/kokoro.web.js"],
  },
};

// Returns the absolute path of `file` (as in `files` above) from the package, downloading it on first use.
export async function vendorFile(name, file) {
  const pkg = PACKAGES[name];
  const dir = join(HERE, ".cache/npm", `${name}-${pkg.version}`);
  const out = join(dir, file);
  if (existsSync(out)) return out;
  mkdirSync(dir, { recursive: true });
  const tgz = join(dir, "package.tgz");
  if (!existsSync(tgz)) {
    const res = await fetch(`https://registry.npmjs.org/${name}/-/${name}-${pkg.version}.tgz`);
    if (!res.ok) throw new Error(`npm registry returned ${res.status} for ${name}@${pkg.version}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const got = `sha512-${createHash("sha512").update(buf).digest("base64")}`;
    if (got !== pkg.integrity) throw new Error(`${name}@${pkg.version}: integrity mismatch (got ${got})`);
    writeFileSync(tgz, buf);
    console.log(`downloaded ${name}@${pkg.version} from the npm registry`);
  } else {
    const got = `sha512-${createHash("sha512").update(readFileSync(tgz)).digest("base64")}`;
    if (got !== pkg.integrity) throw new Error(`${tgz}: integrity mismatch; delete it and build again`);
  }
  const r = spawnSync("tar", ["-xzf", tgz, "-C", dir, ...pkg.files]);
  if (r.status !== 0) throw new Error(`could not extract ${tgz}: ${r.stderr}`);
  return out;
}
