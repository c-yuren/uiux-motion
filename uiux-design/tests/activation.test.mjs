import test from "node:test";
import assert from "node:assert/strict";
import { resolvePreferences, planActivation } from "../scripts/activation-core.mjs";
const defaults = resolvePreferences(),
  plan = (x, s = defaults) => planActivation(x, s);
test("levels scale by relevance and scope", () => {
  assert.equal(plan({ relevance: "none" }).level, 0);
  assert.equal(plan({ relevance: "indirect" }).level, 1);
  assert.deepEqual(plan({ relevance: "unknown" }).readPlan, ["SKILL.md"]);
  for (const [scope, level] of [
    ["local", 2],
    ["feature", 3],
    ["product", 4],
  ])
    assert.equal(plan({ relevance: "direct", scope }).level, level);
});
test("override, manual and cap", () => {
  const s = resolvePreferences({ activation: { mode: "manual", maxAutoLevel: 1 } });
  assert.equal(plan({ relevance: "direct" }, s).level, 0);
  assert.equal(plan({ relevance: "direct", request: "force" }, s).level, 2);
  assert.equal(plan({ relevance: "direct", request: "off", level: 4 }).level, 0);
  const auto = resolvePreferences({}, { activation: { maxAutoLevel: 1 } });
  assert.equal(plan({ relevance: "direct", scope: "product" }, auto).warnings.length, 1);
});
test("field-level precedence and isolation", () => {
  const g = { preferences: { style: "minimal", quality: "refined" }, activation: { maxAutoLevel: 2 } };
  const a = resolvePreferences(g, { preferences: { style: "technical" } }, { preferences: { quality: "signature" } });
  assert.equal(a.preferences.style, "technical");
  assert.equal(a.preferences.quality, "signature");
  assert.equal(a.activation.maxAutoLevel, 2);
  assert.equal(a.sources["preferences.style"], "project");
  assert.equal(resolvePreferences(g).preferences.style, "minimal");
  assert.equal(
    Object.hasOwn(resolvePreferences({ authorization: "implementation-requested" }), "authorization"),
    false,
  );
});
test("narrow loading, duplicate reuse and invalid inputs", () => {
  const a = plan({ relevance: "direct", domains: ["motion"], alreadyActive: true });
  assert.ok(a.reuseActiveSession);
  assert.deepEqual(a.readPlan, ["SKILL.md", "core/activation.md", "modules/motion/guide.md"]);
  assert.match(a.note, /use context routing and confirm the existing target/);
  assert.ok(plan({ relevance: "direct", scope: "product" }).readPlan.includes("core/audit.md"));
  const reused = plan({ relevance: "direct", domains: ["motion"], loadedPaths: [a.readPlan[0]] });
  assert.deepEqual(reused.requiredPaths, a.readPlan);
  assert.deepEqual(reused.readPlan, a.readPlan.slice(1));
  assert.throws(() => plan({ level: 5 }));
  assert.throws(() => resolvePreferences({ activation: { mode: "always" } }));
  assert.throws(() => plan({ domains: ["other"] }));
});
