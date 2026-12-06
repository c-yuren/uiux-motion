import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { addEntity, emptyRegistry, appendCheck, patchCheck, invalidate } from "../scripts/core.mjs";
import { affected } from "../scripts/inspect-core.mjs";
import { recordEvidence, inspectEvidence } from "../scripts/evidence-core.mjs";
import { approve, build, checkHtml, validate } from "../scripts/spec-core.mjs";

const entity = {
  id: "card",
  component: "Card",
  context: "home",
  sourceFiles: ["src\\card.html"],
  dependencies: [],
  checks: [{ id: "appearance", dimension: "visual", subject: "layout" }],
};
const registry = () => addEntity(emptyRegistry(), 0, entity);
const example = () =>
  JSON.parse(fs.readFileSync(new URL("../assets/defaults/design-spec.example.json", import.meta.url), "utf8"));
const cli = fileURLToPath(new URL("../scripts/uiux.mjs", import.meta.url));

test("global impact agrees with invalidation and repeated sync is idempotent", () => {
  const r = registry();
  assert.deepEqual(r.entities[0].sourceFiles, ["src/card.html"]);
  assert.equal(affected(r, ["package.json"])[0].id, "card");
  assert.equal(affected(r, ["pnpm-lock.yaml"])[0].id, "card");
  assert.equal(affected(r, [".uiux/design-system.json"])[0].id, "card");
  assert.deepEqual(affected(r, ["src/bracket[1].html"]), []);
  const next = invalidate(r, 1, ["package.json"]);
  assert.equal(next.entities[0].checks[0].status, "stale");
  assert.equal(invalidate(next, next.revision, ["package.json"]), next);
});

test("approved and locked entities cannot receive executable change decisions", () => {
  for (const protection of ["approved", "locked", "protected"]) {
    assert.throws(
      () =>
        addEntity(emptyRegistry(), 0, { ...entity, protection, checks: [{ ...entity.checks[0], decision: "refine" }] }),
      /Protected entity/,
    );
    const r = addEntity(emptyRegistry(), 0, { ...entity, protection });
    assert.throws(() => patchCheck(r, 1, "card", "appearance", { decision: "replace" }), /Protected entity/);
    assert.throws(
      () => appendCheck(r, 1, "card", { id: "x", dimension: "visual", subject: "new", decision: "remove" }),
      /Protected entity/,
    );
    assert.doesNotThrow(() => patchCheck(r, 1, "card", "appearance", { status: "reviewed" }));
  }
});

test("design edits invalidate approval and incomplete generated HTML fails check", () => {
  const spec = approve(example(), { by: "User", quote: "Approved", at: "2026-01-01T00:00:00Z" });
  assert.equal(validate(spec).errors.length, 0);
  const html = build(spec);
  assert.equal(checkHtml(html).errors.length, 0);
  assert.equal(checkHtml(html.replaceAll("\n", "\r\n")).errors.length, 0);
  assert.ok(checkHtml(html.replace(/<button class="swatch"[\s\S]*?<\/button>/, "")).errors.length);
  spec.meta.name = "Changed design";
  assert.match(validate(spec).errors.join("\n"), /stale/);
});

test("checkpoint and evidence survive commits of captured edits, and shared design changes invalidate them", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-reliability-git-"));
  const project = path.join(root, "demo with spaces");
  const call = (bin, args, cwd = project) => spawnSync(bin, args, { cwd, encoding: "utf8" });
  const git = (...args) => {
    const result = call("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", ...args], root);
    assert.equal(result.status, 0, result.stderr);
  };
  const cliRun = (...args) => call(process.execPath, [cli, ...args]);
  const run = (...args) => {
    const result = cliRun(...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const write = (file, data) => fs.writeFileSync(path.join(project, file), data);
  try {
    git("init", "-q");
    fs.mkdirSync(path.join(project, "src"), { recursive: true });
    write("src/卡片 [1].html", "baseline");
    write("pnpm-lock.yaml", "lockfileVersion: '9.0'");
    run("init");
    git("add", "-A");
    git("commit", "-qm", "Initial committed project");
    write("entity.json", JSON.stringify({ ...entity, sourceFiles: ["src/卡片 [1].html"] }));
    run("add", "0", "entity.json");
    write("src/卡片 [1].html", "changed and staged later");
    fs.unlinkSync(path.join(project, "pnpm-lock.yaml"));
    run("checkpoint", "1");
    assert.deepEqual(run("status", "--json").hits, []);
    fs.writeFileSync(path.join(root, "sibling.txt"), "outside the target project");
    git("add", "-A");
    git("commit", "-qm", "Commit checkpointed edits and a sibling file");
    assert.deepEqual(run("status", "--json").hits, []);
    write(".uiux/evidence.txt", "fixture capture");
    const item = run("evidence-record", "card", ".uiux/evidence.txt", "manual-review", "desktop", "render card");
    const patch = {
      status: "verified",
      decision: "keep",
      evidence: [item],
      gates: Object.fromEntries(
        ["functional", "visual", "accessibility", "regression"].map((gate) => [
          gate,
          { status: "pass", reason: "fixture review", evidence: [item.path] },
        ]),
      ),
    };
    write("patch.json", JSON.stringify({ ...patch, evidence: [{ ...item, type: "source" }] }));
    assert.match(cliRun("patch", "2", "card", "appearance", "patch.json").stderr, /suitable evidence/);
    write("patch.json", JSON.stringify(patch));
    run("patch", "2", "card", "appearance", "patch.json");
    write("scope.json", "[]");
    run("scope", "3", "scope.json");
    git("add", "-A");
    git("commit", "-qm", "Save evidence metadata without touching design sources");
    assert.equal(run("report").integrityComplete, true);
    write(".uiux/design-system.json", "{}");
    assert.equal(run("status", "--json").hits[0].id, "card");
    assert.equal(run("report").integrityComplete, false);
    run("checkpoint", "4");
    assert.match(cliRun("patch", "5", "card", "appearance", "patch.json").stderr, /require revalidation/);
    assert.equal(run("list").entities[0].checks[0].previousEvidence[0].sha256, item.sha256);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("non-Git checkpoint and artifact integrity", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-reliability-"));
  try {
    fs.mkdirSync(path.join(root, "src"));
    fs.writeFileSync(path.join(root, "src/card.html"), "<p>Card</p>");
    fs.writeFileSync(path.join(root, "proof.txt"), "fixture artifact");
    fs.writeFileSync(path.join(root, "entity.json"), JSON.stringify(entity));
    const run = (...args) => {
      const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(result.stdout);
    };
    run("init");
    run("add", "0", "entity.json");
    run("checkpoint", "1");
    assert.deepEqual(run("status", "--json").hits, []);
    const r = run("list");
    const item = recordEvidence(root, r, "card", "proof.txt", "test", "fixture", "render test");
    assert.equal(inspectEvidence(root, r.entities[0], item).status, "intact");
    fs.writeFileSync(path.join(root, "proof.txt"), "changed artifact");
    assert.equal(inspectEvidence(root, r.entities[0], item).status, "changed");
    fs.writeFileSync(path.join(root, "src/card.html"), "<p>Changed</p>");
    assert.equal(run("status", "--json").hits[0].id, "card");
    run("sync", "--json");
    const after = run("list");
    run("sync", "--json");
    assert.equal(run("list").revision, after.revision);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
