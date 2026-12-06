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
  const next = invalidate(r, 1, ["package.json"]);
  assert.equal(next.entities[0].checks[0].status, "stale");
  assert.equal(invalidate(next, next.revision, ["package.json"]), next);
});

test("approved and locked entities cannot receive executable change decisions", () => {
  for (const protection of ["approved", "locked", "protected"]) {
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
  assert.ok(checkHtml(html.replace(/<button class="swatch"[\s\S]*?<\/button>/, "")).errors.length);
  spec.meta.name = "Changed design";
  assert.match(validate(spec).errors.join("\n"), /stale/);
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
