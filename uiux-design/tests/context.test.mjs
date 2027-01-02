import test from "node:test";
import assert from "node:assert/strict";
import { route, normalizeContext, checkContract, findTemplates } from "../scripts/context-core.mjs";
import fs from "node:fs";
const base = {
  schemaVersion: 1,
  productTypes: ["tool"],
  platforms: ["desktop"],
  existing: "yes",
  intent: "adjust",
  scope: "local",
  impact: "low",
  authorization: "implementation-requested",
  domains: ["motion"],
};
test("local adjustment uses a minimal produce plan", () => {
  const a = route(base);
  assert.equal(a.stage, "produce");
  assert.equal(a.depth, "quick");
  assert.equal(a.contractRequired, false);
  assert.equal(a.registryRecommended, false);
  assert.deepEqual(a.readPlan, [
    "core/routing.md",
    "workflows/existing/guide.md",
    "workflows/existing/adjust.md",
    "workflows/produce/guide.md",
    "modules/motion/guide.md",
    "core/quality.md",
  ]);
  const repair = route({ ...base, intent: "repair", domains: [] });
  assert.deepEqual(repair.readPlan, [
    "core/routing.md",
    "workflows/existing/guide.md",
    "workflows/existing/repair.md",
    "workflows/produce/guide.md",
    "core/quality.md",
  ]);
  const reused = route({ ...base, loadedPaths: ["core/routing.md"] });
  assert.deepEqual(reused.requiredPaths, a.readPlan);
  assert.deepEqual(reused.readPlan, a.readPlan.slice(1));
});
test("adjust and repair require a confirmed existing target for production", () => {
  for (const intent of ["adjust", "repair"]) {
    const context = { ...base, intent };
    delete context.existing;
    for (const stage of ["auto", "produce", "both"]) {
      for (const target of [{ existing: "unknown" }, {}]) {
        const result = route({ ...context, ...target, stage });
        assert.equal(result.stage, "design");
        assert.equal(result.productionRequested, false);
        assert.equal(result.productionEligible, false);
        assert.ok(result.readPlan.includes("profiles/context-selection.md"));
        assert.ok(!result.readPlan.includes("workflows/produce/guide.md"));
        assert.ok(result.warnings.some((warning) => warning.includes("confirm the existing target")));
      }
      assert.throws(() => route({ ...context, existing: "no", stage }), /requires an existing subject/);
      const confirmed = route({ ...context, existing: "yes", stage });
      assert.equal(confirmed.stage, stage === "both" ? "both" : "produce");
      assert.equal(confirmed.productionEligible, true);
      assert.equal(confirmed.readPlan.includes("profiles/context-selection.md"), stage === "both");
    }
  }
});
test("the existing target requirement leaves creation eligible", () => {
  for (const existing of ["unknown", "no"]) {
    const result = route({ ...base, intent: "create", existing });
    assert.equal(result.stage, "both");
    assert.equal(result.productionEligible, true);
  }
});
test("the direct fix path preserves authorization, impact, scope and depth checks", () => {
  for (const intent of ["adjust", "repair"]) {
    for (const [override, stage, eligible] of [
      [{ authorization: "read-only", stage: "produce" }, "design", false],
      [{ authorization: "unspecified", stage: "produce" }, "produce", false],
      [{ manualReview: true }, "produce", false],
      [{ impact: "unknown" }, "both", false],
      [{ depth: "deep" }, "produce", true],
      [{ scope: "feature" }, "both", true],
    ]) {
      const result = route({ ...base, intent, ...override });
      assert.equal(result.stage, stage);
      assert.equal(result.productionEligible, eligible);
      assert.ok(result.readPlan.includes("profiles/context-selection.md"));
    }
  }
});
test("read-only and authorization boundaries", () => {
  for (const intent of ["audit", "explore", "validate", "learn", "resume"]) {
    assert.equal(route({ ...base, intent, stage: "both" }).productionEligible, false);
  }
  assert.equal(route({ ...base, stage: "design" }).productionEligible, false);
  assert.equal(route({ ...base, stage: "produce", authorization: "unspecified" }).productionEligible, false);
  for (const impact of ["high", "unknown"]) assert.equal(route({ ...base, impact }).productionEligible, false);
  assert.equal(route({ ...base, manualReview: true }).productionEligible, false);
});
test("composable profiles and full refinement", () => {
  const a = route({
    ...base,
    productTypes: ["presentation", "tool"],
    platforms: ["mobile", "web"],
    domains: [],
    intent: "refine",
    scope: "product",
  });
  assert.equal(a.depth, "deep");
  assert.ok(a.registryRecommended);
  for (const f of a.readPlan) assert.ok(fs.existsSync(new URL("../" + f, import.meta.url)), f);
  assert.ok(a.domains.includes("information"));
  assert.ok(!a.readPlan.includes("profiles/contexts/usage.md"));
  for (const evidence of [{ inputs: ["touch"] }, { usage: ["browsing"] }, { medium: "slides" }]) {
    const plan = route({ ...a.context, ...evidence });
    assert.ok(plan.readPlan.includes("profiles/contexts/usage.md"));
  }
});
test("reject invalid context", () => {
  assert.throws(() => route({ ...base, productTypes: ["unknown"] }));
  assert.throws(() => route({ ...base, existing: "no" }));
  assert.throws(() => normalizeContext({ ...base, taskId: "../foo" }));
});
test("contract checks actual metadata, not approval", () => {
  const d = JSON.parse(fs.readFileSync(new URL("../assets/defaults/design-contract.example.json", import.meta.url)));
  assert.ok(checkContract(d).readyForReview);
  assert.equal(checkContract({ ...d, baseline: "" }).readyForReview, false);
  assert.equal(checkContract({ ...d, status: "superseded" }).readyForReview, false);
  assert.equal(checkContract({ ...d, decisions: [{ ...d.decisions[0], impact: "high" }] }).readyForReview, false);
  assert.equal(checkContract({ ...d, openIssues: ["unknown"] }).readyForReview, false);
});
test("contextual template ranking", () => {
  const catalog = JSON.parse(fs.readFileSync(new URL("../assets/templates/catalog.json", import.meta.url)));
  assert.ok(findTemplates(catalog, base).length);
  assert.ok(findTemplates(catalog, base, "svg").every((x) => x.framework === "svg"));
});
