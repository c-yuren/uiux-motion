import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { route, normalizeContext } from "../scripts/context-core.mjs";
import { resolvePreferences, planActivation } from "../scripts/activation-core.mjs";

const settings = resolvePreferences();
const base = {
  schemaVersion: 1,
  productTypes: ["tool"],
  platforms: ["desktop"],
  existing: "yes",
  intent: "adjust",
  scope: "local",
  impact: "low",
  authorization: "implementation-requested",
};
const schemaDomains = JSON.parse(
  fs.readFileSync(new URL("../schemas/product-context.schema.json", import.meta.url), "utf8"),
).properties.domains.items.enum;

test("aesthetics is accepted by both routers and loads its guide only when requested", () => {
  const r = route({ ...base, domains: ["aesthetics"] });
  assert.deepEqual(r.domains, ["aesthetics"]);
  assert.ok(r.readPlan.includes("modules/aesthetics/guide.md"));
  assert.ok(!r.readPlan.includes("modules/visual/guide.md"));

  const mixed = route({ ...base, domains: ["visual", "aesthetics"] });
  assert.deepEqual(mixed.domains, ["visual", "aesthetics"]);
  assert.ok(mixed.readPlan.includes("modules/visual/guide.md"));
  assert.ok(mixed.readPlan.includes("modules/aesthetics/guide.md"));

  const a = planActivation({ relevance: "direct", scope: "feature", domains: ["aesthetics"] }, settings);
  assert.equal(a.level, 3);
  assert.deepEqual(a.domains, ["aesthetics"]);
  assert.ok(a.readPlan.includes("modules/aesthetics/guide.md"));
  // An explicit task opt-out loads nothing, even when aesthetics was listed.
  const off = planActivation({ relevance: "direct", request: "off", domains: ["aesthetics"] }, settings);
  assert.equal(off.level, 0);
  assert.deepEqual(off.readPlan, []);
});

test("aesthetics is never added by default, so existing inputs keep their plans", () => {
  for (const intent of ["create", "redesign", "explore", "audit", "refine", "adjust"])
    for (const scope of ["local", "feature", "product"]) {
      const r = route({ ...base, intent, scope, domains: [] });
      assert.ok(!r.domains.includes("aesthetics"), `${intent}/${scope}`);
      assert.ok(!r.readPlan.some((p) => p.includes("aesthetics")), `${intent}/${scope}`);
    }
  for (const scope of ["local", "feature", "product"]) {
    const a = planActivation({ relevance: "direct", scope }, settings);
    assert.ok(!a.domains.includes("aesthetics"));
    assert.ok(!a.readPlan.some((p) => p.includes("aesthetics")));
  }
});

test("aesthetics name is exact and duplicates or near-misses are rejected", () => {
  for (const bad of ["aesthetic", "Aesthetics", "aesthetics ", "style", ""]) {
    assert.throws(() => route({ ...base, domains: [bad] }), /Invalid domains/, JSON.stringify(bad));
    assert.throws(
      () => planActivation({ relevance: "direct", domains: [bad] }, settings),
      /Invalid domains/,
      JSON.stringify(bad),
    );
  }
  assert.throws(() => route({ ...base, domains: ["aesthetics", "aesthetics"] }), /Invalid domains/);
  assert.throws(
    () => planActivation({ relevance: "direct", domains: ["aesthetics", "aesthetics"] }, settings),
    /Invalid domains/,
  );
  assert.throws(
    () => normalizeContext({ schemaVersion: 1, intent: "adjust", domains: "aesthetics" }),
    /Invalid domains/,
  );
});

test("product-context schema and both routers accept the same domains", () => {
  assert.deepEqual(
    [...schemaDomains].sort(),
    ["aesthetics", "creativity", "information", "interaction", "motion", "templates", "visual"],
  );
  for (const d of schemaDomains) {
    assert.doesNotThrow(() => normalizeContext({ schemaVersion: 1, intent: "adjust", domains: [d] }), d);
    assert.doesNotThrow(() => planActivation({ relevance: "direct", domains: [d] }, settings), d);
  }
});

test("every module the routers accept has a guide file", () => {
  // Dependency: modules/aesthetics/guide.md is written by the document owner; this test stays red until it exists.
  for (const d of schemaDomains)
    assert.ok(fs.existsSync(new URL("../modules/" + d + "/guide.md", import.meta.url)), "modules/" + d + "/guide.md");
});
