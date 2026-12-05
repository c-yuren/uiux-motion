// Static nested-radius check: HTML elements whose classes resolve (through simple class/tag/id rules) to a radius and padding.
import { nestedRadius, minPadding, borderWidth, firstRadius } from "./geometry-core.mjs";

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

function styleMap(files) {
  const rules = [];
  for (const { file, text } of files) {
    if (!/\.(css|scss|less)$/i.test(file)) continue;
    for (const m of text.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
      const decl = {};
      for (const d of m[2].split(";")) {
        const i = d.indexOf(":");
        if (i > 0) decl[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim();
      }
      for (const sel of m[1].split(",")) {
        const s = sel.trim();
        if (/^(?:[a-z][a-z0-9]*)?(?:[.#][\w-]+)*$/i.test(s) && s) rules.push({ s, decl });
      }
    }
  }
  return rules;
}
const matches = (sel, el) => {
  const tag = /^[a-z][a-z0-9]*/i.exec(sel)?.[0];
  if (tag && tag.toLowerCase() !== el.tag) return false;
  for (const [, kind, name] of sel.matchAll(/([.#])([\w-]+)/g))
    if (kind === "." ? !el.classes.includes(name) : el.id !== name) return false;
  return true;
};
const resolve = (rules, el) => {
  const out = {};
  for (const r of rules) if (matches(r.s, el)) Object.assign(out, r.decl);
  return out;
};

function elements(text) {
  const stack = [],
    out = [];
  for (const m of text.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const [, closing, name, attrs] = m;
    const tag = name.toLowerCase();
    if (closing) {
      const i = stack.map((e) => e.tag).lastIndexOf(tag);
      if (i >= 0) stack.length = i;
      continue;
    }
    const cls = /\bclass(?:Name)?\s*=\s*"([^"]*)"/.exec(attrs)?.[1] ?? "";
    const el = {
      tag,
      classes: cls.split(/\s+/).filter(Boolean),
      id: /\bid\s*=\s*"([^"]*)"/.exec(attrs)?.[1],
      parent: stack[stack.length - 1] ?? null,
      index: m.index,
    };
    out.push(el);
    if (!VOID.has(tag) && !/\/\s*$/.test(attrs)) stack.push(el);
  }
  return out;
}

export function nestingRules(files, add) {
  const rules = styleMap(files);
  if (!rules.length) return;
  for (const { file, text } of files) {
    if (!/\.(html|vue|svelte|tsx|jsx)$/i.test(file)) continue;
    for (const el of elements(text)) {
      if (!el.parent) continue;
      const own = resolve(rules, el),
        up = resolve(rules, el.parent);
      const inner = firstRadius(own["border-radius"]);
      const outer = firstRadius(up["border-radius"]);
      const pad = minPadding(up.padding ?? "");
      if (Number.isNaN(inner) || Number.isNaN(outer) || Number.isNaN(pad)) continue;
      const gap = pad + borderWidth(up.border, up["border-width"]);
      const hit = nestedRadius({ outer, gap, inner });
      if (!hit) continue;
      const name = (e) => (e.classes[0] ? `.${e.classes[0]}` : e.id ? `#${e.id}` : e.tag);
      add(
        "nested-radius",
        {
          severity: "nice-to-have",
          title: "Nested rounded shapes are not concentric",
          why: "A rounded child inside a rounded parent looks pinched or its corner pokes at the curve unless its radius is the parent's radius minus the gap.",
          fix: "Set the inner radius to outer radius minus padding and border (never below 0). See modules/visual/geometry.md.",
        },
        file,
        lineOf(text, el.index),
        hit.kind === "pinched"
          ? `${name(el)} radius ${inner}px inside ${name(el.parent)} radius ${outer}px with ${gap}px gap: use about ${hit.expected}px`
          : `${name(el)} has square corners inside ${name(el.parent)} radius ${outer}px with only ${gap}px gap: round it slightly or add space`,
      );
    }
  }
}
