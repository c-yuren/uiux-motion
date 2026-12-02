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
  assert.ok(a.readPlan.includes("workflows/existing/guide.md"));
  assert.ok(!a.readPlan.includes("modules/visual/guide.md"));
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
