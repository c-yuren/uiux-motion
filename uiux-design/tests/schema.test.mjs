import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { emptyRegistry, addEntity, patchCheck, invalidate, migrate } from "../scripts/core.mjs";

// ajv is a repository dev dependency (npm install); the installable skill itself has none.
let Ajv;
try {
  Ajv = (await import("ajv/dist/2020.js")).default;
} catch {}
const skip = Ajv ? false : "ajv not installed (run npm install at the repository root)";

const read = (file) => JSON.parse(fs.readFileSync(new URL("../" + file, import.meta.url), "utf8"));

function validator() {
  const ajv = new Ajv({ strict: false, allErrors: true });
  // The contract schema refers to the context schema by relative file name.
  ajv.addSchema(read("schemas/product-context.schema.json"), "product-context.schema.json");
  return (schemaFile) => {
    const validate = ajv.compile(read(schemaFile));
    return (data) => {
      assert.ok(validate(data), JSON.stringify(validate.errors, null, 1));
    };
  };
}

test("shipped example files satisfy their schemas", { skip }, () => {
  const check = validator();
  check("schemas/preferences.schema.json")(read("assets/defaults/preferences.example.json"));
  check("schemas/product-context.schema.json")(read("assets/defaults/product-context.example.json"));
  check("schemas/design-contract.schema.json")(read("assets/defaults/design-contract.example.json"));
});

test("registries produced by core.mjs satisfy the registry schema", { skip }, () => {
  const check = validator()("schemas/registry.schema.json");
  const evidence = [{ path: "evidence/a.png", description: "fixture" }];
  const gates = Object.fromEntries(
    ["functional", "visual", "accessibility", "regression"].map((key) => [
      key,
      { status: "pass", reason: "fixture", evidence: [evidence[0].path] },
    ]),
  );
  const entity = {
    id: "sidebar",
    component: "Sidebar",
    context: "home",
    sourceFiles: ["src/sidebar.tsx"],
    checks: [
      { id: "appearance", dimension: "visual", subject: "layout" },
      { id: "toggle", dimension: "motion", subject: "open-close" },
    ],
  };
  check(emptyRegistry());
  const added = addEntity(emptyRegistry(), 0, entity);
  check(added);
  const verified = patchCheck(added, 1, "sidebar", "appearance", {
    status: "verified",
    decision: "keep",
    evidence,
    gates,
  });
  check(verified);
  check(invalidate(verified, 2, ["src/sidebar.tsx"]));
  const legacy = {
    schemaVersion: 1,
    revision: 4,
    items: [{ id: "a", component: "Sidebar", context: "home", interaction: "open", protection: "locked" }],
  };
  check(migrate(emptyRegistry(), 0, legacy));
});

test("invalid documents are rejected by the schemas", { skip }, () => {
  const check = validator();
  assert.throws(() => check("schemas/preferences.schema.json")({ activation: { mode: "always" } }));
  assert.throws(() => check("schemas/registry.schema.json")({ schemaVersion: 2 }));
});

test("legacy motion registry satisfies the bundled motion schemas", { skip }, async () => {
  const motion = await import("../modules/motion/scripts/core.mjs");
  const readMotion = (file) =>
    JSON.parse(fs.readFileSync(new URL("../modules/motion/schemas/" + file, import.meta.url), "utf8"));
  const ajv = new Ajv({ strict: false, allErrors: true });
  ajv.addSchema(readMotion("interaction.schema.json"), "interaction.schema.json");
  const validate = ajv.compile(readMotion("registry.schema.json"));
  const registry = { schemaVersion: 1, revision: 0, items: [], unknownScope: ["Discovery not yet completed"] };
  const item = {
    id: "drawer",
    component: "Drawer",
    interaction: "toggle",
    context: "home",
    sourceFiles: ["src/drawer.tsx"],
  };
  const next = motion.addItem(registry, item);
  assert.ok(validate(registry), JSON.stringify(validate.errors));
  assert.ok(validate(next), JSON.stringify(validate.errors));
  assert.ok(validate(motion.invalidate(next, ["src/drawer.tsx"])), JSON.stringify(validate.errors));
});
