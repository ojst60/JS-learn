// Acceptance tests for Project 19: a crash-safe, append-only key-value store.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, appendFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadProject } from "./helpers.mjs";

const { skip, mod } = await loadProject("kv-store");
const tempDir = () => mkdtempSync(join(tmpdir(), "kv-"));

describe("Project 19: key-value store", { skip }, () => {
  test("set, get, overwrite, delete, keys (sorted)", async () => {
    const dir = tempDir();
    try {
      const db = await mod.open(dir);
      await db.set("b", { n: 1 });
      await db.set("a", [1, 2]);
      await db.set("b", { n: 2 });
      await db.set("c", "temp");
      await db.delete("c");
      assert.deepEqual(await db.get("b"), { n: 2 });
      assert.deepEqual(await db.get("a"), [1, 2]);
      assert.equal(await db.get("c"), undefined);
      assert.deepEqual(await db.keys(), ["a", "b"]);
      await db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("data survives close and reopen", async () => {
    const dir = tempDir();
    try {
      let db = await mod.open(dir);
      await db.set("user:1", { name: "Ada" });
      await db.set("user:2", { name: "Grace" });
      await db.delete("user:2");
      await db.close();
      db = await mod.open(dir);
      assert.deepEqual(await db.get("user:1"), { name: "Ada" });
      assert.equal(await db.get("user:2"), undefined);
      await db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("a torn final record (crash mid-write) is ignored on open", async () => {
    const dir = tempDir();
    try {
      let db = await mod.open(dir);
      await db.set("safe", 1);
      await db.close();
      appendFileSync(join(dir, "data.log"), '{"op":"set","key":"half","va');   // simulate a crash mid-append
      db = await mod.open(dir);
      assert.equal(await db.get("safe"), 1);
      assert.equal(await db.get("half"), undefined);
      await db.set("after", 2);                                                   // the store keeps working
      await db.close();
      db = await mod.open(dir);
      assert.equal(await db.get("after"), 2);
      await db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("compact() shrinks the log and keeps exactly the live data", async () => {
    const dir = tempDir();
    try {
      let db = await mod.open(dir);
      for (let i = 0; i < 200; i++) await db.set("counter", i);
      await db.set("gone", true);
      await db.delete("gone");
      const before = statSync(join(dir, "data.log")).size;
      await db.compact();
      const after = statSync(join(dir, "data.log")).size;
      assert.ok(after < before / 10, `log should shrink a lot (before ${before} bytes, after ${after})`);
      assert.equal(await db.get("counter"), 199);
      await db.close();
      db = await mod.open(dir);
      assert.equal(await db.get("counter"), 199);
      assert.deepEqual(await db.keys(), ["counter"]);
      await db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("rejects values that cannot be stored as JSON", async () => {
    const dir = tempDir();
    try {
      const db = await mod.open(dir);
      await assert.rejects(() => db.set("bad", 1n), TypeError);
      await db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
