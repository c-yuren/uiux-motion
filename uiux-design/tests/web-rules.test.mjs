import test from "node:test";
import assert from "node:assert/strict";
import { inspectFiles } from "../scripts/inspect-core.mjs";

const ids = (files) => inspectFiles(files).map((f) => f.id);
const zh = "這是一段很長的中文內容，用來確認掃描會把它當成真正的中文頁面而不是幾個樣字。";

test("text colours set through custom properties are checked, using the first (light) definition", () => {
  const light = inspectFiles([{ file: "a.css", text: ":root{--muted:#bbbbbb}\n.hint{color:var(--muted)}" }]).find(
    (f) => f.id === "low-contrast-text",
  );
  assert.ok(light);
  assert.match(light.where[0].note, /#bbbbbb/);
  // A later dark-theme override must not replace the light value.
  assert.ok(
    !ids([{ file: "a.css", text: ":root{--ink:#333333}\n.dark{--ink:#eeeeee}\np{color:var(--ink)}" }]).includes(
      "low-contrast-text",
    ),
  );
  assert.ok(ids([{ file: "a.css", text: "p{color:var(--missing, #cccccc)}" }]).includes("low-contrast-text"));
});

test("small hit targets on controls are flagged, padded or inline ones are not", () => {
  assert.ok(ids([{ file: "a.css", text: "button.icon{width:20px;height:20px}" }]).includes("small-target"));
  assert.ok(ids([{ file: "a.css", text: ".btn-close{min-height:1rem}" }]).includes("small-target"));
  assert.ok(!ids([{ file: "a.css", text: "button{height:20px;padding:12px}" }]).includes("small-target"));
  assert.ok(!ids([{ file: "a.css", text: "button{height:44px}" }]).includes("small-target"));
  assert.ok(!ids([{ file: "a.css", text: ".card{height:10px}" }]).includes("small-target"));
});

test("CJK typography rules apply on Chinese pages", () => {
  const page = `<html lang="zh-Hant"><style>body{font-family:Inter, sans-serif}
p{font-style:italic;letter-spacing:-0.02em;line-height:1.2;font-size:16px}
h1{line-height:1.2}</style><p>${zh}</p></html>`;
  const found = inspectFiles([{ file: "index.html", text: page }]);
  const get = (id) => found.find((f) => f.id === id);
  assert.ok(get("cjk-italic"));
  assert.ok(get("cjk-negative-tracking"));
  assert.equal(get("cjk-tight-leading").count, 1, "headings may be tighter");
  assert.ok(get("cjk-no-font"));
  assert.ok(!get("cjk-lang-mismatch"));
});

test("CJK rules stay quiet on Latin pages, sample glyphs and pages with a CJK font", () => {
  const latin = `<html lang="en"><style>h1{letter-spacing:-0.02em;font-style:italic}</style><h1>Hello</h1></html>`;
  assert.deepEqual(
    ids([{ file: "a.html", text: latin }]).filter((x) => x.startsWith("cjk")),
    [],
  );
  const sample = `<html lang="en"><style>h1{letter-spacing:-0.02em}</style><p>The quick brown fox jumps 一二三</p></html>`;
  assert.deepEqual(
    ids([{ file: "a.html", text: sample }]).filter((x) => x.startsWith("cjk")),
    [],
  );
  const good = `<html lang="zh-Hant"><style>:root{--sans:Inter,"PingFang TC","Noto Sans TC",sans-serif}
body{font-family:var(--sans);line-height:1.7}</style><p>${zh}</p></html>`;
  assert.deepEqual(
    ids([{ file: "a.html", text: good }]).filter((x) => x.startsWith("cjk")),
    [],
  );
});

test("a page with Chinese content declared as English is flagged", () => {
  const page = `<html lang="en"><body><p>${zh}</p></body></html>`;
  assert.ok(ids([{ file: "index.html", text: page }]).includes("cjk-lang-mismatch"));
});

test("Tailwind classes are checked only in Tailwind projects", () => {
  const css = { file: "index.css", text: '@import "tailwindcss";' };
  const app = {
    file: "App.tsx",
    text: `export const A = () => (<main>
<p className="text-gray-400 italic tracking-tight leading-tight">${zh}</p>
<p className="bg-gray-800 text-gray-300">${zh}</p>
<button className="h-5 w-5 outline-none transition-all animate-pulse">x</button>
<button className={cn("h-10 px-4 outline-none focus-visible:ring-2")}>Save</button>
</main>);`,
  };
  const found = inspectFiles([css, app]);
  const get = (id) => found.find((f) => f.id === id);
  assert.equal(get("low-contrast-text").count, 1, "light text on a dark background is fine");
  assert.equal(get("small-target").where[0].note, "<button> h-5");
  assert.equal(get("focus-removed").count, 1, "outline-none with a focus ring is fine");
  for (const id of ["transition-all", "no-reduced-motion", "cjk-italic", "cjk-negative-tracking", "cjk-tight-leading"])
    assert.ok(get(id), id);
  assert.ok(
    !inspectFiles([
      css,
      { ...app, text: app.text.replace("animate-pulse", "motion-reduce:animate-none animate-pulse") },
    ]).some((f) => f.id === "no-reduced-motion"),
  );
  // Same markup without Tailwind: class names are not interpreted.
  assert.deepEqual(
    inspectFiles([app]).filter((f) => ["small-target", "cjk-italic", "low-contrast-text"].includes(f.id)),
    [],
  );
});
