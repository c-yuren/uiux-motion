import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validate, build, checkHtml, extract, approve, contrast, grade } from "../scripts/spec-core.mjs";

const example = () =>
  JSON.parse(fs.readFileSync(new URL("../assets/defaults/design-spec.example.json", import.meta.url), "utf8"));
const cli = fileURLToPath(new URL("../scripts/spec.mjs", import.meta.url));

test("contrast and grades follow WCAG", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#fff", "#000"), 21);
  assert.equal(grade(7), "AAA");
  assert.equal(grade(4.5), "AA");
  assert.equal(grade(3.2), "AA-large");
  assert.equal(grade(2.9), "FAIL");
});

test("the bundled example is valid and builds a self-contained sheet whose JSON round-trips", () => {
  const spec = example();
  assert.deepEqual(validate(spec).errors, []);
  const html = build(spec);
  assert.deepEqual(extract(html), spec);
  const r = checkHtml(html);
  assert.deepEqual(r.errors, []);
  assert.doesNotMatch(html, /https?:\/\//);
  assert.match(html, /data-approval="pending"/);
  assert.match(html, /Do not start implementation/);
  assert.equal(build(spec), html, "build is deterministic");
});

test("sheet covers every state for every component, with reasons for n/a", () => {
  const html = build(example());
  for (const s of ["default", "hover", "active", "focus", "disabled", "loading", "error"])
    assert.match(html, new RegExp(`<th>${s}</th>`));
  assert.match(html, /n\/a — Buttons report errors/);
  assert.match(html, /data-live/);
});

test("validation rejects missing states, unknown tokens, unsafe values and bad approval", () => {
  const bad = (mutate, pattern) => {
    const s = example();
    mutate(s);
    assert.match(validate(s).errors.join("\n"), pattern);
    assert.throws(() => build(s));
  };
  bad((s) => delete s.components[0].states.hover, /missing state "hover"/);
  bad((s) => (s.components[0].states.hover = { na: "" }), /needs a reason/);
  bad((s) => (s.components[0].states.default = { na: "none at all" }), /default state cannot be n\/a/);
  bad((s) => (s.components[0].states.hover.background = "{color.nope}"), /unknown token/);
  bad((s) => (s.components[0].states.hover.background = "red; } body { display:none"), /unsafe value/);
  bad((s) => (s.components[0].states.hover["position"] = "fixed"), /not allowed/);
  bad((s) => (s.color["color.text"].light = "rgb(0,0,0)"), /hex colour/);
  bad((s) => (s.approval = { status: "approved" }), /approval\.quote/);
});

test("JSON in the page cannot break out of its script block", () => {
  const s = example();
  s.meta.note = "</script><script>alert(1)</script>";
  s.meta.name = "A </script> product";
  const html = build(s);
  assert.equal((html.match(/<script type="application\/json"/g) ?? []).length, 1);
  assert.equal(extract(html).meta.note, s.meta.note);
  assert.doesNotMatch(html.split('id="design-tokens"')[1].split("</script>")[0], /<\/?script/i);
});

test("check catches tampered numbers, external resources and a faked approval marker", () => {
  const html = build(example());
  const swatch = html.replace(/(data-token="color\.text" data-ratio=")[\d.]+/, "$199.9");
  assert.match(checkHtml(swatch).errors.join("\n"), /color\.text shows 99\.9/);
  const pair = html.replace(/(data-pair="[^"]+" data-theme-of="light" data-ratio=")[\d.]+/, "$15.5");
  assert.match(checkHtml(pair).errors.join("\n"), /should be/);
  assert.match(
    checkHtml(html.replace("<style>", '<style>@import url("https://x.test/a.css");')).errors.join("\n"),
    /external/,
  );
  assert.match(
    checkHtml(html.replace("</body>", '<script src="https://x.test/a.js"></script></body>')).errors.join("\n"),
    /External script/,
  );
  assert.match(
    checkHtml(html.replace('data-approval="pending"', 'data-approval="approved"')).errors.join("\n"),
    /approval marker/,
  );
  assert.match(checkHtml("<html></html>").errors.join("\n"), /No <script/);
});

test("approval needs the user's own words and is recorded in the JSON", () => {
  assert.throws(() => approve(example(), { by: "Sam" }), /--quote/);
  const approved = approve(example(), { by: "Sam", quote: "Looks good, go ahead", at: "2026-01-01T00:00:00Z" });
  assert.deepEqual(validate(approved).errors, []);
  const html = build(approved);
  assert.match(html, /data-approval="approved"/);
  assert.doesNotMatch(html, /Do not start implementation/);
  assert.equal(extract(html).approval.quote, "Looks good, go ahead");
});

test("CLI: init, build, check and approve", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-spec-"));
  try {
    const run = (...a) => spawnSync(process.execPath, [cli, ...a], { cwd: dir, encoding: "utf8" });
    assert.equal(run("init", "spec.json").status, 0);
    assert.equal(run("init", "spec.json").status, 1, "refuses to overwrite");
    const built = run("build", "spec.json", "sheet.html");
    assert.equal(built.status, 0, built.stderr);
    assert.match(built.stdout, /Stop here and ask the user/);
    assert.equal(run("check", "sheet.html").status, 0);
    assert.equal(run("approve", "spec.json", "--by", "Sam").status, 1);
    const ok = run("approve", "spec.json", "--by", "Sam", "--quote", "approved by me", "--html", "sheet.html");
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(run("check", "sheet.html").stdout, /approved/);
    fs.writeFileSync(
      path.join(dir, "sheet.html"),
      fs.readFileSync(path.join(dir, "sheet.html"), "utf8").replace(/data-ratio="[\d.]+"/, 'data-ratio="1"'),
    );
    assert.equal(run("check", "sheet.html").status, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("optional selected state and review notes are validated and shown", () => {
  const s = example();
  s.components[0].states.selected = { background: "{color.text}", color: "{color.surface}" };
  s.openQuestions = ["Keep the dark theme?"];
  s.locked = [{ id: "brand-header", rule: "Approved in March; do not change" }];
  s.unsupportedByThisSheet = ["chart"];
  assert.deepEqual(validate(s).errors, []);
  const html = build(s);
  assert.match(html, /<th>selected<\/th>/);
  assert.match(html, /aria-current="true"/);
  assert.match(html, /Open questions for the reviewer/);
  assert.match(html, /Keep the dark theme\?/);
  assert.match(html, /<strong>brand-header<\/strong> — Approved in March/);
  assert.deepEqual(checkHtml(html).errors, []);
  const noNotes = build(example());
  assert.doesNotMatch(noNotes, /<th>selected<\/th>/);
  assert.match(noNotes, /08 — Machine-readable contract/);
  s.components[0].states.pressed = { opacity: "0.5" };
  assert.match(validate(s).errors.join("\n"), /unknown state "pressed"/);
  s.components[0].states.pressed = undefined;
  delete s.components[0].states.pressed;
  s.openQuestions = "nope";
  assert.match(validate(s).errors.join("\n"), /openQuestions must be a list/);
  s.openQuestions = [{ rule: "no id" }];
  assert.match(validate(s).errors.join("\n"), /openQuestions must be a list/);
});

test("the checked-in example sheet is up to date with the example JSON", () => {
  const file = new URL("../assets/examples/design-spec.example.html", import.meta.url);
  assert.equal(
    fs.readFileSync(file, "utf8"),
    build(example()),
    "Regenerate: node uiux-design/scripts/spec.mjs build uiux-design/assets/defaults/design-spec.example.json uiux-design/assets/examples/design-spec.example.html",
  );
});

test("generated markup keeps quotes inside attributes escaped", () => {
  const html = build(example());
  for (const m of html.matchAll(/ style="([^"]*)"(.)/g)) assert.match(m[2], /[ >/]/, `style attribute broken: ${m[1]}`);
  assert.match(html, /style="font:600 40px\/44px &quot;Avenir Next&quot;/);
});

test("spec validation warns when padding crowds the radius", () => {
  const s = example();
  const d = s.components[0].states.default;
  d["border-radius"] = "{radius.sm}";
  assert.doesNotMatch(validate(s).warnings.join("\n"), /tight for/);
  s.radius["radius.pill"] = 999;
  d["border-radius"] = "{radius.pill}";
  d.padding = "0 {space.2}";
  assert.match(
    validate(s).warnings.join("\n"),
    /button-primary: side padding 8px is tight for a 20px effective radius \(aim for 15px or more\)/,
  );
  d.padding = "0 {space.6}";
  assert.doesNotMatch(validate(s).warnings.join("\n"), /tight for/);
});

test("shape section is derived from tokens and verified by check", () => {
  const html = build(example());
  assert.match(html, /Radius against side padding/);
  assert.match(html, /data-geo-row="pill \(counter-example\)" data-eff="20" data-inline="8" data-status="tight"/);
  assert.match(html, /data-geo-row="radius.sm" data-eff="2" data-inline="16" data-status="ok"/);
  assert.match(html, /data-geo-nest data-outer="16" data-padding="8" data-inner="8"/);
  assert.deepEqual(checkHtml(html).errors, []);
  const flipped = html.replace(
    'data-eff="20" data-inline="16" data-status="ok"',
    'data-eff="20" data-inline="16" data-status="tight"',
  );
  assert.match(checkHtml(flipped).errors.join("\n"), /Shape row pill differs/);
  const nest = html.replace('data-inner="8"', 'data-inner="3"');
  assert.match(checkHtml(nest).errors.join("\n"), /Nested radius figures differ/);
  const s = example();
  s.components = s.components.filter((c) => c.type !== "button");
  for (const c of s.components) delete c.contains;
  assert.doesNotMatch(build(s), /Radius against side padding/);
});

test("spec validation checks nested radii through `contains`", () => {
  const s = example();
  s.radius["radius.lg"] = 16;
  const modal = s.components.find((c) => c.id === "modal-confirm");
  modal.states.default["border-radius"] = "{radius.lg}";
  modal.states.default.padding = "{space.2}";
  const btn = s.components.find((c) => c.id === "button-primary");
  btn.states.default["border-radius"] = "{radius.lg}";
  modal.contains = ["button-primary"];
  assert.match(
    validate(s).warnings.join("\n"),
    /modal-confirm contains button-primary: inner radius 16px is not concentric with outer 16px and 9px gap \(use about 7px\)/,
  );
  btn.states.default["border-radius"] = "{radius.sm}";
  assert.doesNotMatch(validate(s).warnings.join("\n"), /not concentric/);
  btn.states.default["border-radius"] = "{radius.lg}";
  modal.states.default.padding = "{space.8}";
  assert.doesNotMatch(validate(s).warnings.join("\n"), /not concentric/, "ample padding leaves the inner radius free");
  btn.states.default["border-radius"] = "{radius.sm}";
  modal.states.default.padding = "{space.2}";
  modal.contains = ["nope"];
  assert.match(validate(s).errors.join("\n"), /contains must list existing component ids/);
});
