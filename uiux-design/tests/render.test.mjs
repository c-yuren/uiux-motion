import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderInspect, targetUrl, findPlaywright } from "../scripts/render-core.mjs";

const page = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><style>
body{margin:0}.dark{background:#222;color:#555}.wide{width:600px}
button{outline:none;border:0;background:#ddd;width:20px;height:20px}
.spin{animation:s 1s infinite linear}@keyframes s{to{transform:rotate(1turn)}}
</style></head><body><p class="dark">Dark on dark</p><div class="wide">Too wide</div>
<button id="close">x</button><a id="ok" href="#" style="display:inline-block;padding:12px">OK</a>
<div class="spin">o</div></body></html>`;

test("render targets are limited to localhost and files inside the project", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-render-t-"));
  fs.writeFileSync(path.join(root, "a.html"), "<p>x</p>");
  assert.match(targetUrl(root, "a.html"), /^file:/);
  assert.equal(targetUrl(root, "http://localhost:5173/"), "http://localhost:5173/");
  assert.throws(() => targetUrl(root, "https://example.com"), /localhost/);
  assert.throws(() => targetUrl(root, "../outside.html"), /not found/);
});

test("without Playwright the render check reports why and installs nothing", async () => {
  const before = process.env.UIUX_PLAYWRIGHT;
  process.env.UIUX_PLAYWRIGHT = "off";
  try {
    const r = await renderInspect({ root: os.tmpdir(), target: "x.html" });
    assert.equal(r.ran, false);
    assert.match(r.reason, /Nothing was installed/);
  } finally {
    if (before === undefined) delete process.env.UIUX_PLAYWRIGHT;
    else process.env.UIUX_PLAYWRIGHT = before;
  }
});

test("rendered check measures contrast, overflow, focus, targets and reduced motion", async (t) => {
  if (!findPlaywright(process.cwd())) return t.skip("Playwright not installed");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uiux-render-t-"));
  fs.writeFileSync(path.join(root, "page.html"), page);
  const r = await renderInspect({ root, target: "page.html", widths: [375, 1024] });
  if (!r.ran) return t.skip(r.reason);
  const ids = Object.fromEntries(r.findings.map((f) => [f.id, f.where.map((w) => w.note).join(" | ")]));
  assert.match(ids["render-contrast"], /p\.dark/);
  assert.match(ids["render-overflow"], /div\.wide/);
  assert.match(ids["render-focus-invisible"], /#close/);
  assert.match(ids["render-small-target"], /#close 20x20/);
  assert.doesNotMatch(ids["render-small-target"], /#ok/);
  assert.ok(ids["render-motion-under-reduce"]);
  assert.equal(r.screenshots.length, 2);
});
