// Convert between the design spec JSON and other token formats.
// Import: W3C Design Tokens (DTCG) JSON, as exported by Figma variables plugins and Tokens Studio.
// Export: CSS custom properties, Tailwind v4 @theme, Tailwind v3 theme.extend, and DTCG.

const kebab = (s) =>
  String(s)
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
const px = (v) => {
  if (typeof v === "number") return v;
  if (v && typeof v === "object" && "value" in v) return v.unit === "rem" ? v.value * 16 : v.value;
  const m = /^(-?\d*\.?\d+)(px|rem)?$/.exec(String(v).trim());
  return m ? (m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1])) : null;
};
const short = (k) => k.replace(/^[a-z]+\./, "");
const ms = (v) =>
  v && typeof v === "object" && "value" in v ? `${v.unit === "s" ? v.value * 1000 : v.value}ms` : String(v);
const colorText = (v) => {
  if (typeof v === "string") return v;
  if (v?.hex) return v.hex;
  if (Array.isArray(v?.components)) {
    const [r, g, b] = v.components.map((c) => Math.round(c * 255));
    return "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
  }
  return String(v);
};

/** Flatten a DTCG tree into [{path: [...], type, value, dark}], inheriting $type from groups. */
function flatten(node, trail = [], inherited) {
  const out = [];
  const type = node.$type ?? inherited;
  if ("$value" in node) {
    const dark = node.$extensions?.mode?.dark ?? node.$extensions?.["com.figma"]?.modes?.dark;
    return [{ path: trail, type, value: node.$value, dark }];
  }
  for (const [k, v] of Object.entries(node))
    if (!k.startsWith("$") && v && typeof v === "object") out.push(...flatten(v, [...trail, k], type));
  return out;
}

function resolver(tokens) {
  const byPath = new Map(tokens.map((t) => [t.path.join("."), t]));
  const resolve = (v, mode, depth = 0) => {
    const m = typeof v === "string" && /^\{([^}]+)\}$/.exec(v);
    if (!m || depth > 8) return v;
    const t = byPath.get(m[1]);
    if (!t) return v;
    return resolve(mode === "dark" && t.dark !== undefined ? t.dark : t.value, mode, depth + 1);
  };
  return resolve;
}

const group = (t, ...names) => t.path.slice(0, -1).some((p) => names.includes(kebab(p)));

/** Build a spec from DTCG tokens on top of a base spec (meta, approval and components are kept from the base). */
export function fromDtcg(dtcg, base, dark = null) {
  const tokens = flatten(dtcg);
  if (dark) {
    const darkMap = new Map(flatten(dark).map((t) => [t.path.join("."), t.value]));
    for (const t of tokens) if (darkMap.has(t.path.join("."))) t.dark = darkMap.get(t.path.join("."));
  }
  const resolve = resolver(tokens);
  const spec = structuredClone(base);
  Object.assign(spec, { color: {}, space: {}, radius: {}, motion: {} });
  spec.type = { families: { ...base.type.families }, scale: [] };
  spec.approval = { status: "pending", by: null, at: null, quote: null };
  const skipped = [];
  const name = (t, skip) => kebab(t.path.filter((p) => !skip.includes(kebab(p))).join("-")) || kebab(t.path.at(-1));
  for (const t of tokens) {
    const value = resolve(t.value, "light");
    const type = t.type ?? (typeof value === "string" && /^#|^rgb|^hsl|^oklch/.test(value) ? "color" : undefined);
    if (type === "color") {
      const light = colorText(value);
      const darkValue = t.dark !== undefined ? colorText(resolve(t.dark, "dark")) : light;
      spec.color[`color.${name(t, ["color", "colors"])}`] = { light, dark: darkValue };
    } else if (
      (type === "dimension" || type === "number") &&
      group(t, "space", "spacing", "spaces", "gap", "size", "sizes")
    ) {
      spec.space[`space.${name(t, ["space", "spacing", "spaces", "gap", "size", "sizes"])}`] = px(value);
    } else if (
      (type === "dimension" || type === "number") &&
      group(t, "radius", "radii", "border-radius", "rounded", "corner")
    ) {
      spec.radius[`radius.${name(t, ["radius", "radii", "border-radius", "rounded", "corner"])}`] = px(value);
    } else if (type === "duration") {
      spec.motion[`duration.${name(t, ["duration", "durations", "motion"])}`] = ms(value);
    } else if (type === "cubicBezier") {
      spec.motion[`ease.${name(t, ["ease", "easing", "motion"])}`] = Array.isArray(value)
        ? `cubic-bezier(${value.join(", ")})`
        : String(value);
    } else if (type === "fontFamily") {
      const stack = (Array.isArray(value) ? value : [value])
        .map((f) => (/\s/.test(f) && !/^["']/.test(f) ? `"${f}"` : f))
        .join(", ");
      spec.type.families[/mono|code/i.test(t.path.join(".")) ? "mono" : "sans"] = stack;
    } else if (type === "typography" && value && typeof value === "object") {
      const v = Object.fromEntries(Object.entries(value).map(([k, x]) => [k, resolve(x, "light")]));
      const size = px(v.fontSize);
      const lh =
        typeof v.lineHeight === "number" && v.lineHeight < 4 ? Math.round(v.lineHeight * size) : px(v.lineHeight);
      const em = /^(-?\d*\.?\d+)em$/.exec(String(v.letterSpacing ?? "").trim());
      const ls = em ? Number(em[1]) * size : v.letterSpacing === undefined ? 0 : px(v.letterSpacing);
      spec.type.scale.push({
        token: `type.${name(t, ["typography", "type", "text", "font"])}`,
        size,
        lineHeight: lh ?? Math.round(size * 1.5),
        weight: Number(v.fontWeight ?? 400),
        tracking: ls && size ? Math.round((ls / size) * 1000) / 1000 : 0,
        family: /mono|code/i.test(String(v.fontFamily)) ? "mono" : "sans",
      });
    } else skipped.push(`${t.path.join(".")} (${type ?? "no $type"})`);
  }
  for (const k of ["space", "radius", "motion"]) if (!Object.keys(spec[k]).length) spec[k] = structuredClone(base[k]);
  if (!spec.type.scale.length) spec.type.scale = structuredClone(base.type.scale);
  if (!Object.keys(spec.color).length) spec.color = structuredClone(base.color);
  // Components keep their base references; list the ones the imported tokens do not define.
  const defined = new Set([
    ...Object.keys(spec.color),
    ...Object.keys(spec.space),
    ...Object.keys(spec.radius),
    ...Object.keys(spec.motion),
  ]);
  const refs = (c) => (JSON.stringify(c).match(/\{[a-z]+\.[a-z0-9-]+\}/g) ?? []).map((r) => r.slice(1, -1));
  const all = spec.components ?? [];
  const kept = all.filter((c) => refs(c).every((r) => defined.has(r)));
  const dropped = all.filter((c) => !kept.includes(c)).map((c) => c.id);
  const missing = [...new Set(all.flatMap(refs))].filter((r) => !defined.has(r));
  // Keep the example components only if they fit the imported tokens; otherwise the spec has none yet.
  spec.components = kept;
  return { spec, skipped, missing, dropped };
}

const cssName = (token) => "--" + token.replace(/\./g, "-");
const typeVars = (spec, prefix = "--type-") =>
  spec.type.scale.flatMap((t) => {
    const n = prefix + t.token.replace(/^type\./, "");
    return [
      `${n}-size: ${t.size}px;`,
      `${n}-line-height: ${t.lineHeight}px;`,
      `${n}-weight: ${t.weight};`,
      `${n}-tracking: ${t.tracking}em;`,
    ];
  });
const unit = (v) => (typeof v === "number" ? `${v}px` : v);

/** CSS custom properties: light on :root, dark under prefers-color-scheme and [data-theme="dark"]. */
export function toCss(spec) {
  const light = [
    ...Object.entries(spec.color).map(([k, v]) => `${cssName(k)}: ${v.light};`),
    `--font-sans: ${spec.type.families.sans};`,
    `--font-mono: ${spec.type.families.mono};`,
    ...typeVars(spec),
    ...Object.entries({ ...spec.space, ...spec.radius, ...spec.motion }).map(([k, v]) => `${cssName(k)}: ${unit(v)};`),
  ];
  const dark = Object.entries(spec.color)
    .filter(([, v]) => v.dark && v.dark !== v.light)
    .map(([k, v]) => `${cssName(k)}: ${v.dark};`);
  const block = (sel, lines, pad = "") => `${pad}${sel} {\n${lines.map((l) => `${pad}  ${l}`).join("\n")}\n${pad}}`;
  const out = [
    `/* Generated from ${spec.meta?.name ?? "design spec"} ${spec.meta?.version ?? ""} (approval: ${spec.approval?.status}). */`,
    block(":root", light),
  ];
  if (dark.length)
    out.push(
      `@media (prefers-color-scheme: dark) {\n${block(':root:not([data-theme="light"])', dark, "  ")}\n}`,
      block(':root[data-theme="dark"]', dark),
    );
  return out.join("\n\n") + "\n";
}

/** Tailwind v4: an @theme block (CSS-first configuration) plus dark overrides. */
export function toTailwind(spec) {
  const lines = [
    ...Object.entries(spec.color).map(([k, v]) => `--color-${short(k)}: ${v.light};`),
    `--font-sans: ${spec.type.families.sans};`,
    `--font-mono: ${spec.type.families.mono};`,
    ...spec.type.scale.flatMap((t) => {
      const n = short(t.token);
      return [
        `--text-${n}: ${t.size}px;`,
        `--text-${n}--line-height: ${t.lineHeight}px;`,
        `--text-${n}--font-weight: ${t.weight};`,
        `--text-${n}--letter-spacing: ${t.tracking}em;`,
      ];
    }),
    ...Object.entries(spec.space).map(([k, v]) => `--spacing-${short(k)}: ${unit(v)};`),
    ...Object.entries(spec.radius).map(([k, v]) => `--radius-${short(k)}: ${unit(v)};`),
    ...Object.entries(spec.motion)
      .filter(([k]) => k.startsWith("ease."))
      .map(([k, v]) => `--ease-${short(k)}: ${v};`),
    ...Object.entries(spec.breakpoints ?? {}).map(([k, v]) => `--breakpoint-${k}: ${unit(v)};`),
  ];
  const dark = Object.entries(spec.color)
    .filter(([, v]) => v.dark && v.dark !== v.light)
    .map(([k, v]) => `  --color-${short(k)}: ${v.dark};`);
  const out = [
    `/* Tailwind v4. Generated from ${spec.meta?.name ?? "design spec"}; durations are in tokens.css. */`,
    `@import "tailwindcss";`,
    `@theme {\n${lines.map((l) => "  " + l).join("\n")}\n}`,
  ];
  if (dark.length)
    out.push(`@media (prefers-color-scheme: dark) {\n  :root {\n${dark.map((l) => "  " + l).join("\n")}\n  }\n}`);
  return out.join("\n\n") + "\n";
}

/** Tailwind v3: a theme.extend object that points at the CSS variables from toCss (so dark mode follows them). */
export function toTailwind3(spec) {
  const vars = (obj) => Object.fromEntries(Object.keys(obj).map((k) => [short(k), `var(${cssName(k)})`]));
  const extend = {
    colors: vars(spec.color),
    spacing: vars(spec.space),
    borderRadius: vars(spec.radius),
    fontFamily: { sans: "var(--font-sans)", mono: "var(--font-mono)" },
    fontSize: Object.fromEntries(
      spec.type.scale.map((t) => {
        const n = short(t.token);
        return [
          n,
          [
            `var(--type-${n}-size)`,
            {
              lineHeight: `var(--type-${n}-line-height)`,
              fontWeight: `var(--type-${n}-weight)`,
              letterSpacing: `var(--type-${n}-tracking)`,
            },
          ],
        ];
      }),
    ),
    transitionDuration: vars(
      Object.fromEntries(Object.entries(spec.motion).filter(([k]) => k.startsWith("duration."))),
    ),
    transitionTimingFunction: vars(
      Object.fromEntries(Object.entries(spec.motion).filter(([k]) => k.startsWith("ease."))),
    ),
    screens: Object.fromEntries(Object.entries(spec.breakpoints ?? {}).map(([k, v]) => [k, unit(v)])),
  };
  return `// Tailwind v3 theme. Load tokens.css (spec.mjs export SPEC css) before Tailwind's layers.\n/** @type {import('tailwindcss').Config} */\nmodule.exports = { theme: { extend: ${JSON.stringify(extend, null, 2).replace(/\n/g, "\n  ")} } };\n`;
}

/** W3C Design Tokens with dark values under $extensions.mode.dark; fromDtcg reads it back. */
export function toDtcg(spec) {
  const out = { color: {}, space: {}, radius: {}, duration: {}, ease: {}, font: {}, typography: {} };
  for (const [k, v] of Object.entries(spec.color))
    out.color[short(k)] = {
      $type: "color",
      $value: v.light,
      ...(v.dark && v.dark !== v.light ? { $extensions: { mode: { dark: v.dark } } } : {}),
    };
  for (const [k, v] of Object.entries(spec.space)) out.space[short(k)] = { $type: "dimension", $value: `${v}px` };
  for (const [k, v] of Object.entries(spec.radius)) out.radius[short(k)] = { $type: "dimension", $value: `${v}px` };
  for (const [k, v] of Object.entries(spec.motion))
    if (k.startsWith("duration.")) out.duration[short(k)] = { $type: "duration", $value: v };
    else
      out.ease[short(k)] = { $type: "cubicBezier", $value: (/\(([^)]+)\)/.exec(v)?.[1] ?? "").split(",").map(Number) };
  for (const [k, v] of Object.entries(spec.type.families))
    out.font[k] = { $type: "fontFamily", $value: v.split(",").map((f) => f.trim().replace(/^["']|["']$/g, "")) };
  for (const t of spec.type.scale)
    out.typography[short(t.token)] = {
      $type: "typography",
      $value: {
        fontFamily: `{font.${t.family}}`,
        fontSize: `${t.size}px`,
        lineHeight: t.lineHeight / t.size,
        fontWeight: t.weight,
        letterSpacing: `${t.tracking}em`,
      },
    };
  return out;
}
