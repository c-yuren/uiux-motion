import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fetchBounded } from "../scripts/provider-core.mjs";
import { buildIndex } from "../scripts/provider-index-core.mjs";

const providerCli = fileURLToPath(new URL("../scripts/provider.mjs", import.meta.url));

const streamOf = (...chunks) => ({
  ok: true,
  status: 200,
  body: {
    getReader() {
      let index = 0;
      return {
        read: async () => (index < chunks.length ? { done: false, value: chunks[index++] } : { done: true }),
        cancel: async () => {},
      };
    },
  },
});

test("fetchBounded returns text, forbids redirects and sets a timeout signal", async () => {
  let seen;
  const text = await fetchBounded("https://example.test/x", {
    fetchImpl: async (url, options) => {
      seen = options;
      return streamOf(Buffer.from("hel"), Buffer.from("lo"));
    },
  });
  assert.equal(text, "hello");
  assert.equal(seen.redirect, "error");
  assert.ok(seen.signal instanceof AbortSignal);
});

test("fetchBounded rejects oversized bodies, HTTP errors and redirects", async () => {
  await assert.rejects(
    fetchBounded("https://example.test/x", {
      fetchImpl: async () => streamOf(Buffer.alloc(6), Buffer.alloc(6)),
      maxBytes: 10,
    }),
    /exceeds/,
  );
  await assert.rejects(
    fetchBounded("https://example.test/x", { fetchImpl: async () => ({ ok: false, status: 404 }) }),
    /404/,
  );
  await assert.rejects(
    fetchBounded("https://example.test/x", {
      fetchImpl: async () => {
        throw new TypeError("redirect mode is set to error");
      },
    }),
    /redirect/,
  );
});

test("fetch command refuses to touch the network without --allow-network", () => {
  const run = (...args) => spawnSync(process.execPath, [providerCli, ...args], { encoding: "utf8" });
  const refused = run("fetch", "tide-progress");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /--allow-network/);
  assert.equal(run("locate", "does-not-exist").status, 1);
  const located = run("locate", "tide-progress");
  assert.equal(located.status, 0);
  assert.match(JSON.parse(located.stdout).raw, /^https:\/\/raw\.githubusercontent\.com\//);
  assert.equal(run("search", "x", "--limit").status, 1);
  assert.equal(run("search", "x", "--group", "nope").status, 1);
  assert.equal(run("search", "x", "--bogus", "1").status, 1);
});

const fixture = () => ({
  "gallery/works.js": [
    "const originalCore = [",
    "  { id: 'orb', title: '球', en: 'Orb', type: 'Control' },",
    "];",
    "const originalInputs = [",
    "  ['input-a', '輸入', 'Input A', 'Input'],",
    "].map(x => x);",
    "const originalActions = [",
    "  ['action-a', '動作', 'Action A', 'Action'],",
    "].map(x => x);",
    "const originalVisuals = [",
    "  ['hue-orbit', '色', 'Hue Orbit', 'Visual'],",
    "].map(x => x);",
    "const originalGestures = [",
    "  ['swipe', '滑', 'Swipe', 'Gesture'],",
    "].map(x => x);",
  ].join("\n"),
  "gallery/loaders/originals.mjs": "  key: 'ring',\n  name: 'Ring',\n  nameZh: '環',\n  group: 'spinners'",
  "gallery/loaders/motifs.mjs": "  key: 'dots',\n  name: 'Dots',\n  nameZh: '點',\n  group: 'motifs'",
  "gallery/fluent-ui/catalog.mjs": [
    "const controls = [",
    "  ['button', 'Button', 'Control'],",
    "];",
    "const forms = [",
    "  ['drawer', 'Drawer', 'Overlay'],",
    "];",
    "const navigation = [",
    "  ['tabs', 'Tabs', 'Navigation'],",
    "];",
    "const feedback = [",
    "  ['toast', 'Toast', 'Feedback'],",
    "];",
  ].join("\n"),
  "gallery/astryx/showcases.mjs": '  ["card", "Card", "layout/card.tsx", 1],\nnot a row',
  "gallery/astryx/variants.mjs": '  ["variant-card", "Card variant", "layout/card-variant.tsx", 1],',
  "gallery/astryx/experimental/stories.mjs": "  ['chart-a', 'Chart A', 'charts/line', 'Default', 'chart'],",
  "gallery/astryx/catalog.mjs":
    "const adapted = [\n  ['slider', 'Slider', 'x', 'Input', 'forms', 'default', 'SliderDemo'],\n].map(x => x);",
});

test("buildIndex maps every source group and rejects malformed rows", () => {
  const index = buildIndex(fixture(), "a".repeat(40));
  const ids = (group) => index.groups[group].map((x) => x.id).sort();
  assert.deepEqual(ids("original"), ["action-a", "hue-orbit", "input-a", "orb", "swipe"]);
  assert.deepEqual(ids("loader"), ["dots", "ring"]);
  assert.deepEqual(ids("fluent"), ["fluent-button", "fluent-drawer", "fluent-tabs", "fluent-toast"]);
  assert.ok(index.groups.astryx.some((x) => x.id === "astryx-chart-a" && x.experimental));
  assert.equal(index.groups.original.find((x) => x.id === "hue-orbit").path, "gallery/originals/color.html");
  assert.equal(index.groups.fluent.find((x) => x.id === "fluent-drawer").entry, "DrawerDemo");

  const broken = fixture();
  broken["gallery/astryx/showcases.mjs"] = '  ["only", "three", "cols"],';
  assert.throws(() => buildIndex(broken, "a".repeat(40)), /Unexpected Astryx row/);

  const duplicate = fixture();
  duplicate["gallery/loaders/motifs.mjs"] = "  key: 'ring',\n  name: 'Ring',\n  nameZh: '環',\n  group: 'motifs'";
  assert.throws(() => buildIndex(duplicate, "a".repeat(40)), /Duplicate ring/);
});
