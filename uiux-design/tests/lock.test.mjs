import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withLock, isStale, STALE_AFTER_MS } from "../scripts/lock.mjs";

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "uiux-lock-"));
const deadPid = () => {
  // A pid that is guaranteed not to be alive: start and reap a short-lived child.
  const pid = 2 ** 22 + 12345;
  try {
    process.kill(pid, 0);
  } catch {
    return pid;
  }
  return 2 ** 30;
};

test("lock is released after success and after failure", () => {
  const dir = tempDir();
  try {
    assert.equal(
      withLock(dir, () => 42),
      42,
    );
    assert.ok(!fs.existsSync(path.join(dir, ".write.lock")));
    assert.throws(
      () =>
        withLock(dir, () => {
          throw new Error("boom");
        }),
      /boom/,
    );
    assert.ok(!fs.existsSync(path.join(dir, ".write.lock")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("live lock blocks with an actionable message", () => {
  const dir = tempDir();
  try {
    withLock(dir, () => {
      assert.throws(() => withLock(dir, () => {}), /Another write is in progress.*delete the lock file/s);
      assert.ok(fs.existsSync(path.join(dir, ".write.lock")), "inner failure must not remove the outer lock");
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("lock left by a dead process is reclaimed (JSON and legacy pid-only formats)", () => {
  const dir = tempDir();
  const file = path.join(dir, ".write.lock");
  try {
    for (const content of [JSON.stringify({ pid: deadPid(), createdAt: Date.now() }), String(deadPid())]) {
      fs.writeFileSync(file, content);
      assert.equal(isStale(file), true);
      assert.equal(
        withLock(dir, () => "ok"),
        "ok",
      );
      assert.ok(!fs.existsSync(file));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("lock of a live process is not reclaimed based on age", () => {
  const dir = tempDir();
  const file = path.join(dir, ".write.lock");
  try {
    fs.writeFileSync(file, JSON.stringify({ pid: process.pid, createdAt: Date.now() }));
    assert.equal(isStale(file), false);
    assert.equal(isStale(file, Date.now() + STALE_AFTER_MS + 1000), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("symlinked lock directory is refused", (t) => {
  const dir = tempDir();
  const target = path.join(dir, "target");
  const link = path.join(dir, "link");
  try {
    fs.mkdirSync(target);
    try {
      fs.symlinkSync(target, link, "junction");
    } catch (error) {
      if (error.code === "EPERM" || error.code === "EACCES") {
        t.skip("OS does not permit symlink creation");
        return;
      }
      throw error;
    }
    assert.throws(() => withLock(link, () => {}), /symlinked/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
