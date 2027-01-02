import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { route } from "../scripts/context-core.mjs";

const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(skillRoot, file), "utf8");
const { cases } = JSON.parse(read("tests/fixtures/reference-cases.json"));

const criteria = "modules/aesthetics/criteria.md";
const topicGuides = [
  "modules/information/dashboard-redesign.md",
  "modules/visual/color-roles.md",
  "modules/visual/surfaces.md",
  "modules/interaction/navigation-patterns.md",
  "modules/interaction/feedback-patterns.md",
  "modules/motion/references/loading.md",
];
const newFiles = [criteria, ...topicGuides];
const base = {
  schemaVersion: 1,
  productTypes: ["dashboard"],
  platforms: ["web"],
  existing: "yes",
  authorization: "implementation-requested",
  impact: "low",
};

// Files reachable from SKILL.md by following relative Markdown links, with their hop count.
function reach() {
  const depth = new Map([["SKILL.md", 0]]);
  const queue = ["SKILL.md"];
  while (queue.length) {
    const file = queue.shift();
    if (!file.endsWith(".md")) continue;
    for (const match of read(file).matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(match[1])) continue;
      const absolute = path.resolve(skillRoot, path.dirname(file), match[1]);
      const target = path.relative(skillRoot, absolute).replaceAll("\\", "/");
      if (target.startsWith("..") || depth.has(target) || !fs.existsSync(path.join(skillRoot, target))) continue;
      depth.set(target, depth.get(file) + 1);
      queue.push(target);
    }
  }
  return depth;
}

test("every new guide is reachable from SKILL.md and from its specialist or workflow entry", () => {
  const depth = reach();
  for (const file of newFiles) assert.ok(depth.has(file), `${file} is not linked from SKILL.md`);
  assert.equal(depth.get(criteria), 1, "criteria is one hop from SKILL.md");
  const entries = {
    "modules/information/dashboard-redesign.md": ["modules/information/guide.md", "profiles/products/dashboard.md"],
    "modules/visual/color-roles.md": ["modules/visual/guide.md"],
    "modules/visual/surfaces.md": ["modules/visual/guide.md", "workflows/produce/guide.md"],
    "modules/interaction/navigation-patterns.md": ["modules/interaction/guide.md", "core/routing.md"],
    "modules/interaction/feedback-patterns.md": [
      "modules/interaction/guide.md",
      "modules/motion/references/patterns.md",
    ],
    "modules/motion/references/loading.md": ["modules/motion/guide.md", "modules/motion/references/patterns.md"],
  };
  for (const [guide, from] of Object.entries(entries)) {
    const name = path.basename(guide);
    for (const entry of from) assert.ok(read(entry).includes(name), `${entry} does not point to ${name}`);
  }
  for (const entry of ["workflows/design/guide.md", "core/quality.md", "workflows/shared/audit.md", "core/routing.md"])
    assert.ok(read(entry).includes("aesthetics/criteria.md"), `${entry} does not point to criteria`);
});

test("eight distinct decisions link to the correct guides and have matching evaluation cases", () => {
  const index = read(criteria);
  assert.doesNotMatch(index, /\bR[1-8]\b|\bframes?\s+\d|\bvideo\b|\| Frames \|/i);
  const [dashboard, color, surfaces, navigation, feedback, loading] = topicGuides;
  const expected = [
    [dashboard, "stable-frame-and-staged-entry", /orientation/i],
    [color, "", /themes/i],
    [loading, "", /outlasts/i],
    [feedback, "", /cancelled/i],
    [dashboard, "", /metrics/i],
    [surfaces, "", /clip/i],
    [navigation, "", /destinations/i],
    [feedback, "meaningful-and-optional-effects", /movement/i],
  ];
  const rows = index.split("\n").filter((line) => line.startsWith("| ") && line.includes("]("));
  assert.equal(rows.length, expected.length);
  for (const [i, [guide, anchor, situation]] of expected.entries()) {
    const matches = rows.filter((row) => situation.test(row.split("|")[1]));
    assert.equal(matches.length, 1);
    const [, problem, decision, check, link] = matches[0].split("|");
    assert.ok(problem.trim() && decision.trim() && check.trim());
    const [, file, fragment = ""] = link.match(/\]\(([^)#]+)(?:#([^)]+))?\)/);
    assert.equal(path.posix.join(path.posix.dirname(criteria), file), guide);
    assert.equal(fragment, anchor);
    const headings = [...read(guide).matchAll(/^## (.+)$/gm)].map((m) => m[1].toLowerCase().replaceAll(" ", "-"));
    if (anchor) assert.ok(headings.includes(anchor), anchor);
    assert.ok(
      cases.some((c) => c.refs.includes("R" + (i + 1)) && c.guides.includes(guide)),
      guide,
    );
  }
});

test("each case's guides exist and keep the phrases that carry the judgment", () => {
  assert.ok(cases.length >= 10);
  const ids = new Set(cases.map((c) => c.id));
  assert.equal(ids.size, cases.length, "case ids are unique");
  for (const c of cases) {
    assert.ok(c.prompt && c.counterExample && c.acceptance, `${c.id} needs prompt, counterExample and acceptance`);
    const text = c.guides
      .map((g) => read(g))
      .join("\n")
      .toLowerCase();
    for (const phrase of c.must) assert.ok(text.includes(phrase.toLowerCase()), `${c.id}: missing "${phrase}"`);
  }
  for (const wanted of [
    "dashboard-too-template",
    "sidebar-choice",
    "unknown-progress",
    "reduced-motion-feedback",
    "spacing-only-fix",
  ])
    assert.ok(ids.has(wanted), `case ${wanted} is missing`);
});

test("routing loads the specialist guide only; reference guides stay on demand", () => {
  const depth = reach();
  for (const c of cases) {
    const plan = route({ ...base, ...c.route }).readPlan;
    for (const file of newFiles) assert.ok(!plan.includes(file), `${c.id}: ${file} must not be in the read plan`);
    for (const domain of c.route.domains) assert.ok(plan.includes(`modules/${domain}/guide.md`), `${c.id}: ${domain}`);
    for (const g of c.guides) assert.ok(depth.has(g), `${c.id}: ${g} is unreachable`);
  }
});

test("negative cases stay small: a spacing-only fix or a read-only critique loads no criteria", () => {
  const spacing = cases.find((c) => c.id === "spacing-only-fix");
  const plan = route({ ...base, ...spacing.route }).readPlan;
  assert.ok(!plan.some((p) => p.includes("aesthetics")));
  assert.ok(read("workflows/existing/adjust.md").includes("stays local"));
  const critique = cases.find((c) => c.id === "read-only-critique");
  assert.ok(critique.negative && spacing.negative);
  assert.ok(read("modules/aesthetics/guide.md").includes("critique only"));
  assert.ok(read("workflows/shared/audit.md").includes("read-only"));
  // Reference criteria may not override a lock, scope or read-only request.
  assert.ok(read(criteria).includes("keeps its own scope"));
});

test("every topic guide ends in observable acceptance, counter-examples and a reduced-motion or fallback path", () => {
  for (const file of topicGuides) {
    const text = read(file);
    assert.match(text, /^## Acceptance/m, `${file}: acceptance table`);
    assert.match(text, /counter-example/i, `${file}: counter-example`);
  }
  for (const file of ["modules/motion/references/loading.md", "modules/interaction/feedback-patterns.md"])
    assert.match(read(file), /reduced motion/i, file);
  assert.match(read("modules/visual/surfaces.md"), /^## Fallbacks/m);
  assert.match(read("modules/visual/color-roles.md"), /heuristic/i);
});

test("new files store no source imagery, handles, private paths, reference palettes or author code", () => {
  const forbidden = [
    /!\[/,
    /[A-Za-z]:\\/,
    /\/Users\//,
    /AppData/i,
    /(^|\s)@[a-z0-9_]{3,}/i,
    /framer-motion|whileHover|glass-card/,
    /#F5F1E8|#242424|#FFB547|#101828|#344861|#48F5C4/i,
  ];
  for (const file of newFiles) {
    const text = read(file);
    for (const pattern of forbidden) assert.ok(!pattern.test(text), `${file} matches ${pattern}`);
  }
  assert.match(read(criteria), /still cannot establish timing, curves or hidden behavior/i);
});
