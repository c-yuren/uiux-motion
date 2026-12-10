import test from "node:test";
import assert from "node:assert/strict";
import { inspectFiles } from "../scripts/inspect-core.mjs";
import { planFixes, previewDiff } from "../scripts/fix-core.mjs";

const files = [
  {
    file: "a.html",
    text: '<html lang="en"><head><meta name="viewport" content="width=device-width, user-scalable=no"><style>\nbutton{outline:none}\n.x{transition:opacity .2s}\n</style></head><body><button>Go</button></body></html>',
  },
  { file: "b.html", text: "<html lang=\"en\"><style>\na:focus{outline:0}\n</style><a href='#'>b</a></html>" },
];

test("safe fixes are planned per page, and a second pass finds nothing left", () => {
  const findings = inspectFiles(files);
  const plan = planFixes(findings, files, new Set(), ["focus-removed", "no-reduced-motion", "zoom-blocked"]);
  const a = plan.edits.find((e) => e.file === "a.html").after;
  assert.match(a, /:focus-visible \{/);
  assert.match(a, /prefers-reduced-motion: reduce/);
  assert.match(a, /content="width=device-width"/);
  assert.match(previewDiff(plan.edits[0]), /^\+.*outline: 2px solid currentColor/m);
  const next = files.map((f) => ({ ...f, text: plan.edits.find((e) => e.file === f.file)?.after ?? f.text }));
  const left = inspectFiles(next).map((f) => f.id);
  for (const id of ["focus-removed", "no-reduced-motion", "zoom-blocked"]) assert.ok(!left.includes(id), id);
});

test("protected or dirty files are not changed, and judgement calls are left alone", () => {
  const findings = inspectFiles(files);
  const plan = planFixes(findings, files, new Set(["a.html"]), ["zoom-blocked", "transition-all", "focus-removed"]);
  assert.ok(!plan.edits.some((e) => e.file === "a.html"));
  assert.ok(plan.skipped.some((s) => /a\.html is protected/.test(s.reason)));
  assert.deepEqual(planFixes(findings, files, new Set(), ["no-lang"]).edits, []);
});
