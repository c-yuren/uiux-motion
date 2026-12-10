import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fromDtcg, toCss, toTailwind, toTailwind3, toDtcg } from "../scripts/tokens-core.mjs";
import { validate } from "../scripts/spec-core.mjs";

const json = (u) => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), "utf8"));
const base = json("../assets/defaults/design-spec.example.json");
const dtcg = json("./fixtures/tokens.dtcg.json");

test("DTCG import resolves aliases, units, colour objects, typography and dark mode", () => {
  const { spec, skipped, dropped } = fromDtcg(dtcg, base);
  assert.deepEqual(spec.color["color.surface"], { light: "#ffffff", dark: "#0b0f17" });
  assert.equal(spec.color["color.accent"].light, "#2563eb");
  assert.equal(spec.space["space.2"], 8, "0.5rem");
  assert.equal(spec.radius["radius.md"], 8);
  assert.equal(spec.motion["ease.out"], "cubic-bezier(0.2, 0, 0, 1)");
  assert.deepEqual(spec.type.scale[0], {
    token: "type.body",
    size: 16,
    lineHeight: 26,
    weight: 400,
    tracking: 0,
    family: "sans",
  });
  assert.match(spec.type.families.sans, /"PingFang TC"/);
  assert.deepEqual(skipped, ["shadow.card (shadow)"]);
  assert.ok(dropped.length, "example components that need missing tokens are left out");
  assert.equal(spec.approval.status, "pending");
  assert.deepEqual(
    validate(spec).errors.filter((e) => !/^component/.test(e)),
    [],
  );
});

test("export to CSS, Tailwind v4 and v3, and a lossless DTCG round trip", () => {
  const { spec } = fromDtcg(dtcg, base);
  const css = toCss(spec);
  assert.match(css, /:root \{[\s\S]*--color-surface: #ffffff;/);
  assert.match(css, /prefers-color-scheme: dark[\s\S]*--color-surface: #0b0f17;/);
  assert.match(toTailwind(spec), /@theme \{[\s\S]*--text-body--line-height: 26px;/);
  const sandbox = { module: {} };
  vm.runInNewContext(toTailwind3(spec), sandbox);
  assert.equal(sandbox.module.exports.theme.extend.colors.surface, "var(--color-surface)");
  const again = fromDtcg(toDtcg(spec), base).spec;
  for (const k of ["color", "space", "radius", "motion", "type"]) assert.deepEqual(again[k], spec[k], k);
});

test("the bundled example spec survives export and re-import unchanged", () => {
  const again = fromDtcg(toDtcg(base), base).spec;
  for (const k of ["color", "space", "radius", "motion", "type"]) assert.deepEqual(again[k], base[k], k);
  assert.equal(again.components.length, base.components.length);
});
