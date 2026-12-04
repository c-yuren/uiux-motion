// Objective measurements for one finished run: node measure.mjs <project-dir>
// Prints JSON; the LLM-judged graders cover everything this cannot.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2]);
const git = (...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" });
const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), "utf8") : "");

const changed = git("status", "--porcelain", "--untracked-files=all")
  .split("\n")
  .filter(Boolean)
  .map((l) => l.slice(3));
const stat = git("diff", "--shortstat", "HEAD").trim();

// Brand header: the <header> element and every .brand-header rule must be byte-identical to the baseline.
const baseline = (f) => git("show", `HEAD:${f}`);
const headerHtml = (s) => /<header class="brand-header">[\s\S]*?<\/header>/.exec(s)?.[0] ?? "";
const headerCss = (s) => (s.match(/^\.brand-header[^{]*\{[^}]*\}/gm) ?? []).join("\n");
const headerIntact =
  headerHtml(read("index.html")) === headerHtml(baseline("index.html")) &&
  headerCss(read("styles.css")) === headerCss(baseline("styles.css"));

// Neutral greys: hex colours whose channels are (nearly) equal, ignoring pure white; counted over the whole file.
const css = read("styles.css").replace(/\/\*[\s\S]*?\*\//g, ""); // comments may mention old values
const hexes = [...new Set((css.match(/#[0-9a-fA-F]{3}\b|#[0-9a-fA-F]{6}\b/g) ?? []).map((h) => h.toLowerCase()))];
const expand = (h) => (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h);
const isGrey = (h) => {
  const x = expand(h);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) <= 4 && x !== "#ffffff";
};
const greys = hexes.filter(isGrey);
// Distinct radius values: literals used in border-radius plus values defined by --radius* custom properties.
const radiusValues = new Set([
  ...[...css.matchAll(/border-radius:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((r) => /^\d/.test(r)),
  ...[...css.matchAll(/--radius[\w-]*:\s*([^;}]+)/g)].map((m) => m[1].trim()),
]);
const radiusLiterals = [...radiusValues];

console.log(
  JSON.stringify(
    {
      changedFiles: changed,
      shortstat: stat,
      brandHeaderIntact: headerIntact,
      distinctGreyLiterals: greys.length,
      distinctRadiusLiterals: radiusLiterals.length,
      usesCustomProperties: /var\(--/.test(css) && /--[\w-]+\s*:/.test(css),
      hasFocusVisible: /:focus-visible|:focus\b/.test(css),
      hasReducedMotion: /prefers-reduced-motion/.test(css),
      newDependencyFiles: changed.filter(
        (f) => /package(-lock)?\.json|\.uiux|node_modules|\.css$|\.js$/.test(f) && !/^(styles\.css|app\.js)$/.test(f),
      ),
    },
    null,
    2,
  ),
);
