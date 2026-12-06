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
test("CLI rejects stale revisions and a symlinked registry", (t) => {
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
    try {
      fs.symlinkSync(real, reg, "file");
    } catch (error) {
      if (error.code === "EPERM" || error.code === "EACCES") {
        t.diagnostic("Symlink assertion unavailable without OS permission");
        return;
      }
      throw error;
    }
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

test("check covers Android layout XML and React Native, and ignores unrelated XML", () => {
  const p = project();
  try {
    const w = (f, t) => {
      fs.mkdirSync(path.dirname(path.join(p.root, f)), { recursive: true });
      fs.writeFileSync(path.join(p.root, f), t);
    };
    w(
      "app/src/main/res/layout/main.xml",
      '<LinearLayout>\n<ImageView android:src="@drawable/a" />\n<EditText android:id="@+id/n" />\n<EditText android:hint="Email" />\n<TextView android:textSize="10sp" android:textColor="#aaaaaa" />\n<TextView android:textSize="14dp" />\n<Button android:layout_width="30dp" android:layout_height="48dp" />\n</LinearLayout>',
    );
    w("pom.xml", "<project><ImageView/></project>");
    w(
      "Screen.js",
      "import { Animated, Pressable, TextInput, Image } from 'react-native';\nAnimated.timing(v, {}).start();\n<Image source={a} />\n<Pressable onPress={go}><Text>Go</Text></Pressable>\n<TextInput placeholder=\"Name\" />\n",
    );
    const r = JSON.parse(p.run("check", "--json").stdout);
    assert.equal(r.scanned, 2);
    const at = (id) =>
      r.findings
        .find((x) => x.id === id)
        ?.where.map((x) => `${x.file.split("/").pop()}:${x.line}`)
        .sort();
    assert.deepEqual(at("native-no-label"), ["Screen.js:3", "main.xml:2"]);
    assert.deepEqual(at("input-no-label"), ["Screen.js:5", "main.xml:3"]);
    assert.deepEqual(at("small-text"), ["main.xml:5"]);
    assert.deepEqual(at("text-not-sp"), ["main.xml:6"]);
    assert.deepEqual(at("small-tap-target"), ["main.xml:7"]);
    assert.deepEqual(at("rn-no-role"), ["Screen.js:4"]);
    assert.ok(at("no-reduced-motion-react-native"));
    assert.ok(!at("no-reduced-motion"));
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});

test("check ignores comments, compiled output, generics and spread props", () => {
  const p = project();
  try {
    const w = (f, t) => fs.writeFileSync(path.join(p.root, f), t);
    w(
      "doc.tsx",
      "import { TextInput, Image } from 'react-native';\n/**\n * <TextInput />\n * <Image source={x} />\n */\n// <Image source={y} />\nconst r = React.useRef<TextInput>(null);\nconst a = <TextInput {...rest} />;\nconst b = <TextInput onChangeText={(t) => set(t)} />;\n",
    );
    w("built.js", "'use strict';\n<Image source={x} />\n//# sourceMappingURL=built.js.map\n");
    const r = JSON.parse(p.run("check", "--json").stdout);
    const lines = (id) => r.findings.find((f) => f.id === id)?.where.map((x) => `${x.file}:${x.line}`);
    assert.deepEqual(lines("input-no-label"), ["doc.tsx:9"]);
    assert.equal(lines("native-no-label"), undefined);
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});

test("check flags padding that crowds a corner radius", () => {
  const p = project();
  try {
    fs.writeFileSync(
      path.join(p.root, "a.css"),
      ".pill { height: 40px; border-radius: 999px; padding: 0 8px; }\n.ok { height: 40px; border-radius: 999px; padding: 0 20px; }\n.small { border-radius: 4px; padding: 2px 4px; }\n.round { border-radius: 50%; padding: 0; width: 40px; height: 40px; }\n.big { border-radius: 24px; padding: 8px 12px; }\n",
    );
    const f = JSON.parse(p.run("check", "--json").stdout).findings.find((x) => x.id === "radius-crowds-content");
    assert.deepEqual(
      f.where.map((w) => w.line),
      [1, 5],
    );
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});

test("check flags nested radii that are not concentric", () => {
  const p = project();
  try {
    fs.writeFileSync(
      path.join(p.root, "a.css"),
      ".card { border-radius: 16px; padding: 8px; border: 1px solid #ccc; }\n.pinched { border-radius: 16px; }\n.good { border-radius: 7px; }\n.card2 { border-radius: 24px; padding: 2px; }\n.sq { border-radius: 0; }\n.big { border-radius: 24px; padding: 40px; }\n.roomy { border-radius: 10px; padding: 22px; }\n.btnr { border-radius: 10px; }\n.tiny { border-radius: 0; }\n",
    );
    fs.writeFileSync(
      path.join(p.root, "a.html"),
      '<div class="card">\n<div class="pinched">a</div>\n<div class="good">b</div>\n</div>\n<div class="card2">\n<div class="sq">c</div>\n</div>\n<div class="big"><span class="tiny">d</span></div>\n<div class="roomy"><span class="btnr">e</span></div>\n<img src="x.png" alt="">',
    );
    const f = JSON.parse(p.run("check", "--json").stdout).findings.find((x) => x.id === "nested-radius");
    assert.deepEqual(
      f.where.map((w) => w.line),
      [2, 6],
    );
    assert.match(f.where[0].note, /\.pinched radius 16px inside \.card radius 16px with 9px gap: use about 7px/);
    assert.match(f.where[1].note, /square corners/);
    assert.match(p.run("check").stdout, /\(\.pinched radius 16px/);
  } finally {
    fs.rmSync(p.root, { recursive: true, force: true });
  }
});
