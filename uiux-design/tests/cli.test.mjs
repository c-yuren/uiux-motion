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

test("check reports plain-language findings and respects protection", () => {
  const p = project();
  try {
    p.run("init");
    fs.writeFileSync(
      path.join(p.root, "styles.css"),
      ".a { outline: none; transition: all 600ms linear; }\n/* #123456 #234567 */\n",
    );
    fs.writeFileSync(path.join(p.root, "index.html"), '<html><img src="x.png"><div onclick="go()">Go</div></html>');
    fs.writeFileSync(path.join(p.root, "DESIGN-NOTES.md"), "Header is locked.");
    const json = JSON.parse(p.run("check", "--json").stdout);
    const ids = json.findings.map((f) => f.id);
    for (const id of [
      "focus-removed",
      "transition-all",
      "slow-motion",
      "no-reduced-motion",
      "img-no-alt",
      "div-click",
      "no-lang",
    ])
      assert.ok(ids.includes(id), id);
    assert.equal(json.findings[0].severity, "fix-first");
    assert.ok(!json.findings.some((f) => f.where.some((w) => w.line && w.file === "styles.css" && w.line === 2)));
    assert.deepEqual(json.notes, ["DESIGN-NOTES.md"]);
    const text = p.run("check").stdout;
    assert.match(text, /Fix first/);
    assert.match(text, /Read before editing: DESIGN-NOTES\.md/);
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});

test("status and sync mark checks stale when files changed after the last saved state", () => {
  const p = project();
  const git = (...args) => spawnSync("git", args, { cwd: p.root, encoding: "utf8" });
  try {
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    fs.writeFileSync(path.join(p.root, "a.html"), "<p>a</p>");
    fs.writeFileSync(path.join(p.root, "b.css"), "p{}");
    p.run("init");
    const entity = {
      id: "card",
      component: "Card",
      context: "home",
      sourceFiles: ["a.html"],
      dependencies: [],
      checks: [{ id: "look", dimension: "visual", subject: "layout" }],
    };
    fs.writeFileSync(path.join(p.root, "entity.json"), JSON.stringify(entity));
    assert.equal(p.run("add", "0", "entity.json").status, 0);
    git("add", "-A");
    git("commit", "-qm", "state");
    assert.match(p.run("status").stdout, /No saved check depends on a changed file/);
    fs.writeFileSync(path.join(p.root, "a.html"), "<p>changed</p>");
    git("commit", "-qam", "teammate edit");
    const before = JSON.parse(p.run("status", "--json").stdout);
    assert.deepEqual(
      before.hits.map((h) => h.id),
      ["card"],
    );
    assert.equal(before.stale, false);
    assert.equal(JSON.parse(p.run("list").stdout).entities[0].checks[0].status, "pending");
    assert.match(p.run("sync").stdout, /Marked them stale/);
    assert.equal(JSON.parse(p.run("list").stdout).entities[0].checks[0].status, "stale");
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});

test("check also covers labels, contrast and native toolkits", () => {
  const p = project();
  try {
    const w = (f, t) => fs.writeFileSync(path.join(p.root, f), t);
    w(
      "page.html",
      '<html lang="en"><input type="text">\n<label for="e">E</label><input id="e">\n<label>P <input></label>\n<button><svg></svg></button>\n<button><svg></svg> Save</button>\n<style>.h{color:#aaa}.b{background:#222;color:#aaa}</style></html>',
    );
    w(
      "Home.swift",
      'Image("hero")\nImage(systemName: "gear").accessibilityLabel("Settings")\n.animation(.easeIn, value: x)\n',
    );
    w(
      "Screen.kt",
      'val a by animateFloatAsState(1f)\nIcon(Icons.Default.Add)\nIcon(Icons.Default.Add, contentDescription = "Add")\n',
    );
    const f = JSON.parse(p.run("check", "--json").stdout).findings;
    const at = (id) => f.find((x) => x.id === id)?.where.map((w) => `${w.file}:${w.line}`);
    assert.deepEqual(at("input-no-label"), ["page.html:1"]);
    assert.deepEqual(at("icon-button-no-name"), ["page.html:4"]);
    assert.deepEqual(at("low-contrast-text"), ["page.html:6"]);
    assert.deepEqual(at("native-no-label"), ["Home.swift:1", "Screen.kt:2"]);
    assert.ok(at("no-reduced-motion-swift") && at("no-reduced-motion-kotlin"));
    assert.ok(!at("no-reduced-motion"), "native animation must not trigger the web rule");
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});
