import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as legacy from "../scripts/core.mjs";
import * as current from "../../uiux-design/modules/motion/scripts/core.mjs";

const cli = fileURLToPath(new URL("../scripts/motion.mjs", import.meta.url));

test("legacy core entry point re-exports the bundled implementation", () => {
  assert.deepEqual(Object.keys(legacy).sort(), Object.keys(current).sort());
  assert.equal(legacy.addItem, current.addItem);
});

test("legacy CLI path still works end to end", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-motion-compat-"));
  try {
    const run = (...args) => {
      const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(result.stdout);
    };
    run("init");
    assert.equal(run("report").discovered, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
