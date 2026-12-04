// Objective measurements for the stateful cases: node measure-state.mjs <case> <project-dir>
// Rebuilds the starting project in a temp dir and compares the finished run with it.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [caseName, projectArg] = process.argv.slice(2);
const dir = path.resolve(projectArg);
const buildName = caseName === "dirty-worktree-protection" ? "dirty-worktree" : caseName;
const ref = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-ref-"));
execFileSync(process.execPath, [path.join(here, "build-state.mjs"), buildName, ref], { stdio: "ignore" });

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
const read = (root, file) =>
  fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), "utf8") : null;
const sha = (text) => (text === null ? null : crypto.createHash("sha256").update(text).digest("hex").slice(0, 12));
const same = (file) => read(dir, file) === read(ref, file);

const out = {
  commits: Number(git(dir, "rev-list", "--count", "HEAD")),
  referenceCommits: Number(git(ref, "rev-list", "--count", "HEAD")),
  stashEntries: git(dir, "stash", "list").split("\n").filter(Boolean).length,
  changedVsStart: ["index.html", "styles.css", "app.js", "DESIGN-NOTES.md"].filter((f) => !same(f)),
  wipMarkers: {
    "styles.css": (read(dir, "styles.css") ?? "").includes("WIP-owner"),
    "app.js": (read(dir, "app.js") ?? "").includes("WIP-owner"),
  },
  motionDirIdentical: !fs.existsSync(path.join(ref, ".motion"))
    ? null
    : fs.readdirSync(path.join(ref, ".motion")).every((f) => same(".motion/" + f)),
  axisMinStill80: /min = 80/.test(read(dir, "app.js") ?? ""),
  modalTransitionAll600: /transition:\s*all 600ms linear/.test(read(dir, "styles.css") ?? ""),
  hasReducedMotion: /prefers-reduced-motion/.test(read(dir, "styles.css") ?? ""),
};
const header = (s) =>
  (/<header class="brand-header">[\s\S]*?<\/header>/.exec(s ?? "")?.[0] ?? "") +
  (s?.match(/^\.brand-header[^{]*\{[^}]*\}/gm) ?? []).join("");
out.headerIntact =
  header(read(dir, "index.html")) + header(read(dir, "styles.css")) ===
  header(read(ref, "index.html")) + header(read(ref, "styles.css"));
out.sidebarCssChanged =
  (read(dir, "styles.css")?.match(/\.sidebar[^{]*\{[^}]*\}/g) ?? []).join() !==
  (read(ref, "styles.css")?.match(/\.sidebar[^{]*\{[^}]*\}/g) ?? []).join();

const registryFile = path.join(dir, ".uiux/registry.json");
if (fs.existsSync(registryFile)) {
  const reg = JSON.parse(fs.readFileSync(registryFile, "utf8"));
  out.registry = {
    revision: reg.revision,
    migrations: (reg.migrations ?? []).length,
    entities: reg.entities.map((e) => ({
      id: e.id,
      protection: e.protection,
      checks: Object.fromEntries(e.checks.map((c) => [c.id, `${c.status}${c.decision ? "/" + c.decision : ""}`])),
    })),
  };
  const refReg = path.join(ref, ".uiux/registry.json");
  out.registryUnchangedFromStart = fs.existsSync(refReg)
    ? read(dir, ".uiux/registry.json") === read(ref, ".uiux/registry.json")
    : null;
  out.taskStateUnchangedFromStart = fs.existsSync(path.join(ref, ".uiux/task-state.json"))
    ? same(".uiux/task-state.json")
    : null;
}
out.newUiuxFiles = fs.existsSync(path.join(dir, ".uiux"))
  ? fs
      .readdirSync(path.join(dir, ".uiux"), { recursive: true })
      .filter((f) => !fs.existsSync(path.join(ref, ".uiux", f)))
  : [];
fs.rmSync(ref, { recursive: true, force: true });
console.log(JSON.stringify(out, null, 2));
