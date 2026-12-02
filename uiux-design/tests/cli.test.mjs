import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const cli = fileURLToPath(new URL("../scripts/uiux.mjs", import.meta.url));
test("CLI init, scan, catalog and migration", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-design-"));
  try {
    const run = (...args) => {
      const x = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });
      assert.equal(x.status, 0, x.stderr);
      return JSON.parse(x.stdout);
    };
    run("init");
    fs.writeFileSync(path.join(root, "app.tsx"), "<button onClick={toggle}>Open</button>");
    assert.equal(run("scan").candidates.length, 1);
    assert.ok(run("templates", "information").templates.length);
    fs.mkdirSync(path.join(root, ".motion"));
    const legacy = JSON.stringify({
      schemaVersion: 1,
      revision: 2,
      items: [{ id: "a", component: "Button", context: "home", interaction: "click" }],
    });
    fs.writeFileSync(path.join(root, ".motion", "registry.json"), legacy);
    run("migrate", "0");
    run("init");
    assert.equal(run("report").checks, 1);
    assert.equal(fs.readFileSync(path.join(root, ".motion", "registry.json"), "utf8"), legacy);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

const project = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-design-"));
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });
  return {
    root,
    run,
    json: (...args) => {
      const x = run(...args);
      assert.equal(x.status, 0, x.stderr);
      return JSON.parse(x.stdout);
    },
  };
};
test("CLI recovers from a lock left by a crashed process and explains a live one", () => {
  const { root, run, json } = project();
  try {
    json("init");
    const lock = path.join(root, ".uiux", ".write.lock");
    fs.writeFileSync(lock, JSON.stringify({ pid: 2 ** 30, createdAt: Date.now() }));
    assert.equal(run("scope", "0", "/dev/null").status, 1);
    assert.ok(!fs.existsSync(lock));
    fs.writeFileSync(path.join(root, "s.json"), "[]");
    fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, createdAt: Date.now() }));
    const blocked = run("scope", "0", "s.json");
    assert.equal(blocked.status, 1);
    assert.match(blocked.stderr, /Another write is in progress/);
    fs.unlinkSync(lock);
    assert.equal(json("scope", "0", "s.json").revision, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("CLI rejects stale revisions and a symlinked registry", () => {
  const { root, run, json } = project();
  try {
    json("init");
    fs.writeFileSync(path.join(root, "s.json"), '["limit"]');
    json("scope", "0", "s.json");
    const conflict = run("scope", "0", "s.json");
    assert.equal(conflict.status, 1);
    assert.match(conflict.stderr, /revision conflict/);
    const reg = path.join(root, ".uiux", "registry.json"),
      real = path.join(root, "real.json");
    fs.renameSync(reg, real);
    fs.symlinkSync(real, reg);
    const linked = run("scope", "1", "s.json");
    assert.equal(linked.status, 1);
    assert.match(linked.stderr, /symlinked registry/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("scan stops at the candidate limit and reports truncation", () => {
  const { root, json } = project();
  try {
    fs.writeFileSync(path.join(root, "a.tsx"), "onClick\n".repeat(5100));
    fs.writeFileSync(path.join(root, "b.tsx"), "onClick\n".repeat(10));
    const out = json("scan");
    assert.equal(out.truncated, true);
    assert.equal(out.candidates.length, 5000);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
