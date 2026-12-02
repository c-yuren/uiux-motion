// Cross-platform test runner: finds every *.test.mjs and runs them with node --test.
// `node --test <dir>` and shell globs behave differently across Node versions and shells,
// so we pass explicit file paths instead.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skip = new Set(["node_modules", ".git"]);

function collect(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (skip.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collect(full);
    return entry.name.endsWith(".test.mjs") ? [full] : [];
  });
}

const files = collect(root).sort();
if (!files.length) {
  console.error("No test files found");
  process.exit(1);
}
const result = spawnSync(process.execPath, ["--test", ...process.argv.slice(2), ...files], {
  stdio: "inherit",
  cwd: root,
});
process.exit(result.status ?? 1);
