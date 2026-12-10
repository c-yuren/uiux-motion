// Repository consistency checks that unit tests cannot cover:
//   - one version everywhere (package.json, CHANGELOG, READMEs)
//   - bundled LICENSE/NOTICE copies match the repository root
//   - JSON files parse, relative Markdown links resolve
//   - SKILL.md front matter is valid
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (message) => errors.push(message);
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const skipDirs = new Set([".git", "node_modules"]);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (skipDirs.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
const files = walk(root);
const rel = (file) => path.relative(root, file).split(path.sep).join("/");

// Version
const version = JSON.parse(read("package.json")).version;
const changelog = /^## (\d+\.\d+\.\d+)\b/m.exec(read("CHANGELOG.md"))?.[1];
if (changelog !== version) fail(`CHANGELOG latest entry is ${changelog}, package.json is ${version}`);
for (const readme of ["README.md", "README.zh-TW.md"]) {
  if (!fs.existsSync(path.join(root, readme))) {
    fail(`${readme} is missing`);
    continue;
  }
  const title = /^# .*?V?(\d+\.\d+\.\d+)/m.exec(read(readme))?.[1];
  if (title !== version) fail(`${readme} title version is ${title}, package.json is ${version}`);
}

// Bundled copies of legal files
for (const name of ["LICENSE", "NOTICE"]) {
  if (read(name) !== read(`uiux-design/${name}`)) fail(`uiux-design/${name} differs from root ${name}`);
}

// SKILL.md front matter
const skill = read("uiux-design/SKILL.md").replace(/\r\n/g, "\n");
const front = /^---\n([\s\S]*?)\n---/.exec(skill)?.[1] ?? "";
if (!/^name: uiux-design$/m.test(front)) fail("SKILL.md front matter must contain 'name: uiux-design'");
if (!/^description: .{20,}/m.test(front)) fail("SKILL.md front matter must contain a description");
// Agent Skills specification: description is 1-1024 characters; hosts reject longer values on upload.
const description = /^description: (.*)$/m.exec(front)?.[1] ?? "";
if ([...description].length > 1024)
  fail(`SKILL.md description is ${[...description].length} characters; the Agent Skills limit is 1024`);
if (!/^license: Apache-2\.0$/m.test(front)) fail("SKILL.md front matter must declare license Apache-2.0");

// JSON syntax
for (const file of files.filter((f) => f.endsWith(".json"))) {
  try {
    JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail(`${rel(file)}: invalid JSON (${error.message})`);
  }
}

// Relative Markdown links
for (const file of files.filter((f) => f.endsWith(".md"))) {
  const text = fs.readFileSync(file, "utf8");
  for (const match of text.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
    const target = match[1];
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    if (!fs.existsSync(path.resolve(path.dirname(file), target))) fail(`${rel(file)}: broken link ${target}`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => "✗ " + e).join("\n"));
  process.exit(1);
}
console.log(`Consistency checks passed (version ${version}, ${files.length} files).`);
