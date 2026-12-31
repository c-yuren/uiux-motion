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
const schemaUrl = new URL("../schemas/product-context.schema.json", import.meta.url);
const schema = JSON.parse(fs.readFileSync(schemaUrl, "utf8"));
const schemaDomains = schema.properties.domains.items.enum;
const expectedDomains = ["aesthetics", "creativity", "information", "interaction", "motion", "templates", "visual"];
const badDomains = ["aesthetic", "Aesthetics", "aesthetics ", "style", ""];
const duplicateDomains = ["aesthetics", "aesthetics"];
const nonArrayDomains = "aesthetics";
const aestheticsOnly = ["aesthetics"];
const visualAndAesthetics = ["visual", "aesthetics"];

test("aesthetics is accepted by both routers and loads its guide only when requested", () => {
  const r = route({ ...base, domains: aestheticsOnly });
  assert.deepEqual(r.domains, aestheticsOnly);
  assert.ok(r.readPlan.includes("modules/aesthetics/guide.md"));
  assert.ok(!r.readPlan.includes("modules/visual/guide.md"));

  const mixed = route({ ...base, domains: visualAndAesthetics });
  assert.deepEqual(mixed.domains, visualAndAesthetics);
  assert.ok(mixed.readPlan.includes("modules/visual/guide.md"));
  assert.ok(mixed.readPlan.includes("modules/aesthetics/guide.md"));

  const activationInput = { relevance: "direct", scope: "feature", domains: aestheticsOnly };
  const a = planActivation(activationInput, settings);
  assert.equal(a.level, 3);
  assert.deepEqual(a.domains, aestheticsOnly);
  assert.ok(a.readPlan.includes("modules/aesthetics/guide.md"));
  // An explicit task opt-out loads nothing, even when aesthetics was listed.
  const optOutInput = { relevance: "direct", request: "off", domains: aestheticsOnly };
  const off = planActivation(optOutInput, settings);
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
  for (const bad of badDomains) {
    assert.throws(() => route({ ...base, domains: [bad] }), /Invalid domains/, JSON.stringify(bad));
    const activationBad = { relevance: "direct", domains: [bad] };
    assert.throws(() => planActivation(activationBad, settings), /Invalid domains/, JSON.stringify(bad));
  }
  assert.throws(() => route({ ...base, domains: duplicateDomains }), /Invalid domains/);
  const activationDup = { relevance: "direct", domains: duplicateDomains };
  assert.throws(() => planActivation(activationDup, settings), /Invalid domains/);
  const nonArrayContext = { schemaVersion: 1, intent: "adjust", domains: nonArrayDomains };
  assert.throws(() => normalizeContext(nonArrayContext), /Invalid domains/);
});

test("product-context schema and both routers accept the same domains", () => {
  assert.deepEqual([...schemaDomains].sort(), expectedDomains);
  for (const d of schemaDomains) {
    const ctx = { schemaVersion: 1, intent: "adjust", domains: [d] };
    assert.doesNotThrow(() => normalizeContext(ctx), d);
    assert.doesNotThrow(() => planActivation({ relevance: "direct", domains: [d] }, settings), d);
  }
});

test("every module the routers accept has a guide file", () => {
  for (const d of schemaDomains) {
    const guideUrl = new URL("../modules/" + d + "/guide.md", import.meta.url);
    assert.ok(fs.existsSync(guideUrl), "modules/" + d + "/guide.md");
  }
});
