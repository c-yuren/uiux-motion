import { createHash } from "node:crypto";
import { geometryModel, geometryHtml } from "./spec-geometry.mjs";
import { crowdedPadding, nestedRadius, minPadding, borderWidth, firstRadius } from "./geometry-core.mjs";
// Design spec sheet: one JSON is the source of truth, the single-file HTML is generated from it.
// Pure functions only (no file or network access) so they are easy to test.

export const STATES = ["default", "hover", "active", "focus", "disabled", "loading", "error"];
export const ALL_STATES = [...STATES, "selected"]; // "selected" is optional
const statesOf = (c) => (c.states?.selected ? ALL_STATES : STATES);
export const TYPES = ["button", "input", "card", "toast", "modal", "dropdown"];
export const PROPS = new Set([
  "background",
  "color",
  "border",
  "border-color",
  "border-radius",
  "padding",
  "height",
  "min-height",
  "width",
  "gap",
  "font-size",
  "font-weight",
  "opacity",
  "transform",
  "transition",
  "outline",
  "outline-offset",
  "box-shadow",
  "text-decoration",
]);
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const REF = /\{([a-z][a-z0-9.-]*)\}/g;
const cssName = (token) => token.replace(/\./g, "-");
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const fullHex = (h) => (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h).toLowerCase();
const rgb = (h) => [1, 3, 5].map((i) => parseInt(fullHex(h).slice(i, i + 2), 16));
const luminance = (h) => {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};
export const grade = (ratio) => (ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA-large" : "FAIL");
export const hsl = (h) => {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2,
    d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d) hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return `hsl(${Math.round((((hue * 60) % 360) + 360) % 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
};

const noteOk = (x) => typeof x === "string" || (x && typeof x === "object" && typeof x.id === "string" && x.id);
const noteText = (x) => {
  if (typeof x === "string") return esc(x);
  const detail = ["note", "rule", "spec", "source", "asBuilt"].map((k) => x[k]).find((v) => typeof v === "string");
  return `<strong>${esc(x.id)}</strong>${detail ? " — " + esc(detail) : ""}`;
};
const tokenSet = (spec) =>
  new Set([
    ...Object.keys(spec.color ?? {}),
    ...Object.keys(spec.space ?? {}),
    ...Object.keys(spec.radius ?? {}),
    ...Object.keys(spec.motion ?? {}),
  ]);

// Canonical design content, independent of JSON key ordering and approval metadata.
export function designHash(spec) {
  const canonical = (v) => {
    if (Array.isArray(v)) return v.map(canonical);
    if (v && typeof v === "object")
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, canonical(v[k])]),
      );
    return v;
  };
  const { approval, ...design } = spec;
  return createHash("sha256")
    .update(JSON.stringify(canonical(design)))
    .digest("hex");
}

export function validate(spec) {
  const errors = [],
    warnings = [];
  const err = (m) => errors.push(m);
  if (!spec || typeof spec !== "object") return { errors: ["Spec must be a JSON object"], warnings };
  if (spec.schemaVersion !== 1) err("schemaVersion must be 1");
  if (spec.kind !== "design-spec") err('kind must be "design-spec"');
  const ap = spec.approval;
  if (!ap || !["pending", "approved", "changes-requested"].includes(ap.status))
    err("approval.status must be pending, approved or changes-requested");
  else if (ap.status === "approved" && !(ap.by && ap.at && ap.quote))
    err("An approved spec needs approval.by, approval.at and approval.quote (the user's own words)");
  else if (ap.status === "approved" && ap.designHash !== designHash(spec))
    err("Approval is missing or stale: reset to pending and obtain approval for the current design");
  const colors = Object.entries(spec.color ?? {});
  if (!colors.length) err("color must define at least one token");
  let withDark = 0;
  for (const [name, v] of colors) {
    if (!/^color\.[a-z0-9-]+$/.test(name)) err(`Bad color token name: ${name}`);
    if (!HEX.test(v?.light ?? "")) err(`${name}.light must be a 3 or 6 digit hex colour`);
    if (v?.dark !== undefined && v.dark !== null) {
      withDark++;
      if (!HEX.test(v.dark)) err(`${name}.dark must be a 3 or 6 digit hex colour`);
    }
  }
  if (withDark && withDark < colors.length)
    warnings.push("Some colours have a dark value and some do not; dark mode will mix themes");
  if (!withDark) warnings.push("No dark values: the sheet shows a single theme");
  for (const t of spec.type?.scale ?? [])
    for (const k of ["size", "lineHeight", "weight"])
      if (typeof t[k] !== "number") err(`${t.token ?? "type token"}.${k} must be a number`);
  if (!spec.type?.families?.sans || !spec.type?.families?.mono) err("type.families needs sans and mono stacks");
  for (const group of ["space", "radius"])
    for (const [k, v] of Object.entries(spec[group] ?? {}))
      if (typeof v !== "number") err(`${k} must be a number of pixels`);
  const known = tokenSet(spec);
  const ids = new Set();
  const comps = spec.components ?? [];
  if (!Array.isArray(comps) || !comps.length) err("components must list at least one component");
  for (const c of comps) {
    const where = `component ${c?.id}`;
    if (!/^[a-z0-9-]+$/.test(c?.id ?? "")) err(`Bad component id: ${c?.id}`);
    if (ids.has(c.id)) err(`Duplicate component id: ${c.id}`);
    ids.add(c.id);
    if (!TYPES.includes(c.type)) err(`${where}: type must be one of ${TYPES.join(", ")}`);
    if (typeof c.label !== "string" || !c.label) err(`${where}: label required`);
    const numeric = (v) =>
      typeof v === "string" ? v.replace(REF, (_, t) => `${spec.space?.[t] ?? spec.radius?.[t] ?? NaN}px`) : v;
    const d = c.states?.default;
    const hit =
      d &&
      crowdedPadding({ radius: numeric(d["border-radius"]), padding: numeric(d.padding), height: numeric(d.height) });
    if (hit)
      warnings.push(
        `component ${c.id}: side padding ${hit.inline}px is tight for a ${hit.effective}px effective radius (aim for ${hit.min}px or more)`,
      );
    for (const k of Object.keys(c.states ?? {}))
      if (!ALL_STATES.includes(k)) err(`${where}: unknown state "${k}" (allowed: ${ALL_STATES.join(", ")})`);
    for (const s of statesOf(c)) {
      const st = c.states?.[s];
      if (!st) {
        err(`${where}: missing state "${s}" (use {"na": "reason"} when it does not apply)`);
        continue;
      }
      if ("na" in st) {
        if (s === "default") err(`${where}: default state cannot be n/a`);
        if (typeof st.na !== "string" || st.na.trim().length < 5) err(`${where}.${s}: n/a needs a reason`);
        continue;
      }
      for (const [prop, value] of Object.entries(st)) {
        if (!PROPS.has(prop)) err(`${where}.${s}: property "${prop}" is not allowed`);
        if (typeof value !== "string") err(`${where}.${s}.${prop}: value must be a string`);
        else {
          for (const m of value.matchAll(REF))
            if (!known.has(m[1])) err(`${where}.${s}.${prop}: unknown token {${m[1]}}`);
          if (/[;{}<>]|url\(|@import|expression|javascript:/i.test(value.replace(REF, "")))
            err(`${where}.${s}.${prop}: unsafe value`);
        }
      }
    }
  }
  const byId = new Map(comps.map((c) => [c.id, c]));
  const num = (v) =>
    typeof v === "string" ? v.replace(REF, (_, t) => `${spec.space?.[t] ?? spec.radius?.[t] ?? NaN}px`) : v;
  for (const c of comps) {
    if (c.contains === undefined) continue;
    if (!Array.isArray(c.contains) || !c.contains.every((id) => byId.has(id))) {
      err(`component ${c.id}: contains must list existing component ids`);
      continue;
    }
    const d = c.states?.default ?? {};
    const outer = firstRadius(num(d["border-radius"])),
      pad = minPadding(num(d.padding ?? "")),
      gap = pad + borderWidth(num(d.border));
    for (const id of c.contains) {
      const k = byId.get(id).states?.default ?? {};
      const innerRaw = firstRadius(num(k["border-radius"]));
      const hit = nestedRadius({ outer, gap, inner: Number.isNaN(innerRaw) ? 0 : innerRaw });
      if (hit && !Number.isNaN(gap))
        warnings.push(
          hit.kind === "pinched"
            ? `component ${c.id} contains ${id}: inner radius ${innerRaw}px is not concentric with outer ${outer}px and ${gap}px gap (use about ${hit.expected}px)`
            : `component ${c.id} contains ${id}: square corners with only ${gap}px gap inside a ${outer}px radius`,
        );
    }
  }
  for (const k of ["openQuestions", "locked", "unsupportedByThisSheet"])
    if (spec[k] !== undefined && !(Array.isArray(spec[k]) && spec[k].every(noteOk)))
      err(`${k} must be a list of strings or objects with an "id"`);
  for (const p of spec.contrastPairs ?? [])
    for (const k of ["fg", "bg"]) if (!(p[k] in (spec.color ?? {}))) err(`contrastPairs: unknown colour ${p[k]}`);
  return { errors, warnings };
}

const themesOf = (spec) => (Object.values(spec.color).some((v) => v.dark) ? ["light", "dark"] : ["light"]);
const colorIn = (spec, token, theme) => fullHex(spec.color[token][theme] ?? spec.color[token].light);

/** Unique foreground/background pairs: declared ones plus every component state that sets both from colour tokens. */
export function pairs(spec) {
  const map = new Map();
  const add = (fg, bg, used) => {
    const key = `${fg} on ${bg}`;
    if (!map.has(key)) map.set(key, { name: key, fg, bg, used: [] });
    if (used) map.get(key).used.push(used);
  };
  for (const p of spec.contrastPairs ?? []) add(p.fg, p.bg, "declared");
  const whole = /^\{(color\.[a-z0-9-]+)\}$/;
  for (const c of spec.components)
    for (const s of statesOf(c)) {
      const st = c.states[s];
      if (!st || st.na) continue;
      const eff = { ...c.states.default, ...st };
      const fg = whole.exec(eff.color ?? "")?.[1],
        bg = whole.exec(eff.background ?? "")?.[1];
      if (fg && bg) add(fg, bg, `${c.id}/${s}`);
    }
  return [...map.values()];
}

export const pairResults = (spec) =>
  pairs(spec).map((p) => ({
    ...p,
    results: Object.fromEntries(
      themesOf(spec).map((t) => {
        const ratio = contrast(colorIn(spec, p.fg, t), colorIn(spec, p.bg, t));
        return [t, { ratio, grade: grade(ratio) }];
      }),
    ),
  }));

const resolve = (value) => value.replace(REF, (_, t) => `var(--${cssName(t)})`);
const decl = (style) =>
  Object.entries(style)
    .filter(([k]) => k !== "na")
    .map(([k, v]) => `${k}:${resolve(v)}`)
    .join(";");

function componentCss(c) {
  const base = `[data-c="${c.id}"]`;
  const live = `${base}[data-live]`;
  const s = c.states;
  const rules = [`${base}{${decl(s.default)}}`];
  const forced = {
    hover: "hover",
    active: "active",
    focus: "focus",
    disabled: "disabled",
    loading: "loading",
    error: "error",
  };
  for (const k of Object.keys(forced)) if (!s[k].na) rules.push(`${base}[data-state="${k}"]{${decl(s[k])}}`);
  if (!s.hover.na) rules.push(`${live}:hover:not(:disabled){${decl(s.hover)}}`);
  if (!s.active.na) rules.push(`${live}:active:not(:disabled){${decl(s.active)}}`);
  if (!s.focus.na) rules.push(`${live}:focus-visible{${decl(s.focus)}}`);
  if (!s.disabled.na) rules.push(`${live}:disabled,${live}[aria-disabled="true"]{${decl(s.disabled)}}`);
  if (!s.loading.na) rules.push(`${live}.is-loading{${decl(s.loading)}}`);
  if (!s.error.na) rules.push(`${live}.is-error,${live}[aria-invalid="true"]{${decl(s.error)}}`);
  if (s.selected && !s.selected.na) {
    rules.push(`${base}[data-state="selected"]{${decl(s.selected)}}`);
    rules.push(`${live}[aria-pressed="true"],${live}[aria-current],${live}[aria-selected="true"]{${decl(s.selected)}}`);
  }
  return rules.join("\n");
}

function markup(c, state, live) {
  const a = `data-c="${c.id}"${state ? ` data-state="${state}"` : ""}${state === "selected" ? ' aria-current="true"' : ""}${live ? " data-live" : ' data-static tabindex="-1"'}`;
  const label = esc(c.label);
  const dis = state === "disabled" ? " disabled" : "";
  const busy = state === "loading" ? ' class="is-loading" aria-busy="true"' : "";
  switch (c.type) {
    case "button":
      return `<button type="button" ${a}${dis}${busy}${state === "error" ? ' aria-invalid="true"' : ""}>${state === "loading" ? "Working…" : label}</button>`;
    case "input": {
      const err = state === "error" ? ' aria-invalid="true" aria-describedby="e-' + c.id + '"' : "";
      return `<label class="fld"><span>${label}</span><input ${a}${dis} type="text" value="${state ? "name@example.com" : ""}" placeholder="name@example.com"${err}${state === "loading" ? ' aria-busy="true"' : ""}><small id="e-${c.id}" class="msg" ${state === "error" || live ? "" : "hidden"}>${state === "error" ? "Enter a valid address." : ""}</small></label>`;
    }
    case "card":
      return `<div ${a}${state === "disabled" ? ' aria-disabled="true"' : ""}><strong>${label}</strong><p>Supporting text for the card.</p></div>`;
    case "toast":
      return `<div role="status" ${a}>${label}</div>`;
    case "modal":
      return `<div role="dialog" aria-label="${label}" ${a}><strong>${label}</strong><p>This cannot be undone.</p><span class="row"><button type="button" class="ghost" data-close tabindex="${live ? 0 : -1}">Cancel</button></span></div>`;
    case "dropdown":
      return `<button type="button" ${a}${dis} aria-haspopup="listbox" aria-expanded="false">${label} ▾</button>`;
  }
}

function liveBlock(c) {
  const m = markup(c, null, true);
  switch (c.type) {
    case "modal":
      return `<button type="button" class="sheet-btn" data-open="${c.id}">Open ${esc(c.label)}</button><div class="overlay" id="ov-${c.id}" hidden>${m}</div>`;
    case "toast":
      return `<button type="button" class="sheet-btn" data-toast="${c.id}">Show toast</button><div class="toast-slot" id="ts-${c.id}" aria-live="polite"></div><template id="tt-${c.id}">${m}</template>`;
    case "dropdown":
      return `<div class="dd">${m}<ul role="listbox" hidden><li role="option">Newest</li><li role="option">Oldest</li><li role="option">Name</li></ul></div>`;
    default:
      return m;
  }
}

const SHEET_CSS = `
:root{--s-bg:#f4f3ee;--s-fg:#141414;--s-mute:#5c5c57;--s-line:#c9c7be;--s-sans:SANS;--s-mono:MONO}
[data-theme=dark]{--s-bg:#101010;--s-fg:#efeee9;--s-mute:#a3a39d;--s-line:#383835}
*{box-sizing:border-box}html{background:var(--s-bg);color:var(--s-fg)}
body{margin:0;font:15px/1.5 var(--s-sans);padding:0 32px 96px;max-width:1200px;margin-inline:auto}
code,.mono,td.v,.tok{font-family:var(--s-mono);font-size:12px}
header.top{display:grid;grid-template-columns:repeat(12,1fr);gap:16px;padding:40px 0 24px;border-bottom:1px solid var(--s-fg)}
header.top h1{grid-column:1/9;margin:0;font-size:36px;line-height:40px;font-weight:600;letter-spacing:-.02em}
header.top .meta{grid-column:9/13;text-align:right}
.badge{display:inline-block;border:1px solid var(--s-fg);padding:2px 8px;font:600 11px var(--s-mono);letter-spacing:.06em;text-transform:uppercase}
.badge[data-status=pending]{background:var(--s-fg);color:var(--s-bg)}
.gate{margin:16px 0 0;padding:12px 16px;border:1px solid var(--s-fg);font-size:13px}
.bar{position:sticky;top:0;z-index:5;background:var(--s-bg);display:flex;gap:8px;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid var(--s-line)}
.sheet-btn{font:12px var(--s-mono);background:transparent;color:var(--s-fg);border:1px solid var(--s-fg);padding:6px 10px;cursor:pointer}
.sheet-btn[aria-pressed=true]{background:var(--s-fg);color:var(--s-bg)}
section{padding:48px 0 0}
section>h2{font-size:12px;font:600 12px var(--s-mono);letter-spacing:.08em;text-transform:uppercase;border-top:1px solid var(--s-fg);padding-top:8px;margin:0 0 24px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px 12px 8px 0;border-bottom:1px solid var(--s-line);vertical-align:top}
.table-scroll{overflow-x:auto}.table-scroll:focus-visible{outline:2px solid var(--s-fg);outline-offset:2px}
th{font:600 11px var(--s-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--s-mute)}
.sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}
.swatch{border:1px solid var(--s-line);padding:0;background:transparent;color:var(--s-fg);text-align:left;cursor:pointer;font:inherit}
.swatch .chip{height:72px;border-bottom:1px solid var(--s-line)}.swatch .info{padding:8px 10px;display:grid;gap:2px}
.matrix td,.matrix th{padding:12px 12px 12px 0;min-width:130px}
button[data-c]{white-space:nowrap}.matrix td,.matrix th{min-width:150px}.note{color:var(--s-mute);font-size:13px;margin:0 0 12px}.na{color:var(--s-mute);font-size:12px;max-width:150px}
.live{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;padding:16px 0 0;border-bottom:1px solid var(--s-line)}
.fld{display:grid;gap:4px;font-size:13px}.fld input{width:100%;min-width:0}.matrix .fld{width:150px}.msg{color:var(--color-danger);font-size:12px}
.row{display:flex;gap:8px;margin-top:8px}.ghost{background:transparent;border:1px solid currentColor;color:inherit;padding:4px 10px;cursor:pointer}
.stage{background:var(--color-surface);color:var(--color-text);padding:16px;border:1px solid var(--s-line)}
.overlay{position:fixed;inset:0;background:#0008;display:grid;place-items:center;z-index:20}.overlay[hidden]{display:none}
.dd{position:relative}.dd ul{position:absolute;margin:4px 0 0;padding:4px;list-style:none;background:var(--color-raised);border:1px solid var(--color-line);color:var(--color-text);min-width:160px;z-index:3}
.dd li{padding:6px 8px;cursor:pointer}.dd li:hover{background:var(--color-surface)}
.toast-slot{min-height:8px}
.gridov{position:fixed;inset:0;pointer-events:none;z-index:30;display:none;max-width:1200px;margin-inline:auto;padding:0 32px;grid-template-columns:repeat(12,1fr);gap:16px}
.gridov i{background:#ff2d550d;border-inline:1px solid #ff2d5540}.grid-on .gridov{display:grid}
.tip{position:fixed;z-index:40;background:var(--s-fg);color:var(--s-bg);font:11px/1.5 var(--s-mono);padding:8px 10px;pointer-events:none;display:none;white-space:pre}
.inspect [data-c]{outline:1px dashed #ff2d55 !important;outline-offset:2px}
.frame{border:1px solid var(--s-fg);margin:0 auto;container-type:inline-size;transition:width 200ms;overflow:hidden}
.lay{display:grid;gap:12px;padding:12px;grid-template-columns:repeat(12,1fr)}.lay div{border:1px solid var(--s-line);padding:12px;grid-column:span 4;font:11px var(--s-mono)}
@container (max-width:700px){.lay div{grid-column:span 6}}@container (max-width:480px){.lay div{grid-column:span 12}}
@media (max-width:560px){body{padding-inline:16px;overflow-wrap:anywhere}header.top h1,header.top .meta{grid-column:1/-1}header.top .meta{text-align:left}.stage{min-width:0;max-width:100%}[data-geo-icon],[data-geo-nest]{flex-wrap:wrap}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const RUNTIME = `
(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement,tip=$('.tip');
const toggle=(btn,fn)=>btn&&btn.addEventListener('click',()=>{const on=btn.getAttribute('aria-pressed')!=='true';btn.setAttribute('aria-pressed',on);fn(on)});
toggle($('#t-theme'),on=>root.dataset.theme=on?'dark':'light');
toggle($('#t-grid'),on=>root.classList.toggle('grid-on',on));
toggle($('#t-inspect'),on=>root.classList.toggle('inspect',on));
$$('[data-w]').forEach(b=>b.addEventListener('click',()=>{$('.frame').style.width=b.dataset.w+'px'}));
$$('.swatch').forEach(b=>b.addEventListener('click',()=>{navigator.clipboard?.writeText(b.dataset.copy);b.querySelector('.hint').textContent='copied'}));
const lum=c=>{const[r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const nums=s=>(s.match(/[\\d.]+/g)||[]).slice(0,3).map(Number);
document.addEventListener('mouseover',e=>{
 if(!root.classList.contains('inspect'))return;const el=e.target.closest('[data-c]');if(!el){tip.style.display='none';return}
 const cs=getComputedStyle(el),r=el.getBoundingClientRect(),f=nums(cs.color),b=nums(cs.backgroundColor);
 const L=[lum(f),lum(b)].sort((x,y)=>y-x),cr=((L[0]+.05)/(L[1]+.05)).toFixed(2);
 const aria=[...el.attributes].filter(a=>a.name.startsWith('aria-')||a.name==='role').map(a=>a.name+'="'+a.value+'"').join(' ')||'none';
 tip.textContent=el.dataset.c+(el.dataset.state?' / '+el.dataset.state:'')+'\\nsize '+Math.round(r.width)+' x '+Math.round(r.height)+'\\npadding '+cs.padding+'\\nradius '+cs.borderRadius+'\\nfont '+cs.fontSize+'/'+cs.lineHeight+' '+cs.fontWeight+'\\ncontrast '+cr+':1 (text on background)\\naria '+aria;
 tip.style.display='block';tip.style.left=Math.min(innerWidth-260,r.left)+'px';tip.style.top=Math.min(innerHeight-130,r.bottom+8)+'px';
});
document.addEventListener('click',e=>{const s=e.target.closest('[data-static]');if(s)e.preventDefault()},true);
$$('[data-live][data-c]').forEach(el=>{
 if(el.tagName==='BUTTON'&&!el.hasAttribute('aria-haspopup')&&!el.hasAttribute('data-close'))el.addEventListener('click',()=>{if(el.closest('.overlay'))return;el.classList.add('is-loading');el.setAttribute('aria-busy','true');setTimeout(()=>{el.classList.remove('is-loading');el.removeAttribute('aria-busy')},1200)});
 if(el.tagName==='INPUT'){const m=$('.msg',el.closest('label'));const v=()=>{const bad=!/.+@.+\\..+/.test(el.value);el.toggleAttribute('aria-invalid',bad);if(bad)el.setAttribute('aria-invalid','true');m.textContent=bad?'Enter a valid address.':'';m.hidden=!bad};el.addEventListener('blur',v);el.addEventListener('input',()=>{if(el.hasAttribute('aria-invalid'))v()})}
 if(el.hasAttribute('aria-haspopup')){const ul=el.parentElement.querySelector('ul');el.addEventListener('click',()=>{const open=ul.hidden;ul.hidden=!open;el.setAttribute('aria-expanded',open)});ul.addEventListener('click',()=>{ul.hidden=true;el.setAttribute('aria-expanded','false')})}
});
$$('[data-open]').forEach(b=>b.addEventListener('click',()=>{const o=$('#ov-'+b.dataset.open);o.hidden=false;$('[data-close]',o).focus();o.onkeydown=ev=>{if(ev.key==='Escape')close()};const close=()=>{o.hidden=true;b.focus()};$('[data-close]',o).onclick=close;o.onclick=ev=>{if(ev.target===o)close()}}));
$$('[data-toast]').forEach(b=>b.addEventListener('click',()=>{const s=$('#ts-'+b.dataset.toast);s.replaceChildren($('#tt-'+b.dataset.toast).content.cloneNode(true));setTimeout(()=>s.replaceChildren(),2500)}));
})();
`;

const baseFont = (spec) => {
  const t = spec.type.scale.find((x) => x.token === "type.body") ?? spec.type.scale[0];
  return t
    ? `font:${t.weight} ${t.size}px/${t.lineHeight}px ${spec.type.families[t.family] ?? spec.type.families.sans}`
    : "font:inherit";
};
const section = (n, title, body) =>
  `<section id="s${n}"><h2>${String(n).padStart(2, "0")} — ${esc(title)}</h2>${body}</section>`;
const scrollTable = (label, rows) =>
  `<div class="table-scroll" tabindex="0" role="region" aria-label="${esc(label)}"><table>${rows}</table></div>`;

export function build(spec) {
  const { errors } = validate(spec);
  if (errors.length) throw Error("Invalid spec:\n- " + errors.join("\n- "));
  const themes = themesOf(spec);
  const vars = (t) =>
    Object.entries(spec.color)
      .map(([k, v]) => `--${cssName(k)}:${colorIn(spec, k, t)}`)
      .join(";");
  const scalar = [
    ...Object.entries(spec.space).map(([k, v]) => `--${cssName(k)}:${v}px`),
    ...Object.entries(spec.radius).map(([k, v]) => `--${cssName(k)}:${v}px`),
    ...Object.entries(spec.motion).map(([k, v]) => `--${cssName(k)}:${v}`),
  ].join(";");
  const css =
    SHEET_CSS.replace("SANS", () => spec.type.families.sans).replace("MONO", () => spec.type.families.mono) +
    `:root{${vars("light")};${scalar}}` +
    (themes.length > 1 ? `[data-theme=dark]{${vars("dark")}}` : "") +
    `[data-c]{${baseFont(spec)}}\n` +
    spec.components.map(componentCss).join("\n");
  const json = JSON.stringify(spec, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/[\u2028\u2029]/g, "");
  const results = pairResults(spec);
  const fgOf = (token) => results.find((r) => r.fg === token);
  const swatches = Object.keys(spec.color)
    .map((k) => {
      const l = colorIn(spec, k, "light"),
        d = spec.color[k].dark ? colorIn(spec, k, "dark") : null;
      const pr = fgOf(k);
      const line = pr
        ? themes.map((t) => `${t} ${pr.results[t].ratio}:1 ${pr.results[t].grade}`).join(" · ") + ` on ${pr.bg}`
        : "background / non-text";
      return `<button class="swatch" data-copy="${l}" data-token="${k}" data-ratio="${pr ? pr.results.light.ratio : ""}"><div class="chip" style="background:var(--${cssName(k)})"></div><div class="info"><span class="tok">${k}</span><span class="mono">${l} · ${hsl(l)}</span>${d ? `<span class="mono">dark ${d} · ${hsl(d)}</span>` : ""}<span class="mono">${line}</span><span class="mono hint">click to copy</span></div></button>`;
    })
    .join("");
  const typeRows = spec.type.scale
    .map(
      (t) =>
        `<tr><td class="tok">${esc(t.token)}</td><td class="v">${t.size}px / ${t.lineHeight}px</td><td class="v">${t.weight}</td><td class="v">${t.tracking ?? 0}em</td><td><span style="${esc(`font:${t.weight} ${t.size}px/${t.lineHeight}px ${spec.type.families[t.family] ?? spec.type.families.sans};letter-spacing:${t.tracking ?? 0}em`)}">Aa The quick brown fox 一二三</span></td></tr>`,
    )
    .join("");
  const kv = (o, unit) =>
    Object.entries(o)
      .map(([k, v]) => `<tr><td class="tok">${k}</td><td class="v">${v}${unit}</td></tr>`)
      .join("");
  const cols = spec.components.some((c) => c.states.selected) ? ALL_STATES : STATES;
  const matrix = spec.components
    .map((c) => {
      const cells = cols
        .map((s) => {
          const st = c.states[s];
          if (!st) return `<td><div class="na">—</div></td>`;
          return `<td>${st.na ? `<div class="na">n/a — ${esc(st.na)}</div>` : `<div class="stage">${markup(c, s, false)}</div>`}</td>`;
        })
        .join("");
      return `<h3 class="tok" style="margin:24px 0 8px">${c.id} <span style="color:var(--s-mute)">(${c.type})</span></h3><div class="matrix table-scroll" tabindex="0" role="region" aria-label="${esc(c.label)} states"><table><tr>${cols.map((s) => `<th>${s}</th>`).join("")}</tr><tr>${cells}</tr></table></div><div class="live"><span class="tok" style="min-width:120px">live</span><div class="stage">${liveBlock(c)}</div></div>`;
    })
    .join("");
  const contrastRows = results
    .map(
      (r) =>
        `<tr><td class="tok">${esc(r.name)}</td><td class="mono" style="color:var(--s-mute)">${esc(r.used.join(", "))}</td>${themes.map((t) => `<td class="v" data-pair="${esc(r.name)}" data-theme-of="${t}" data-ratio="${r.results[t].ratio}">${t}: ${r.results[t].ratio}:1 ${r.results[t].grade}</td>`).join("")}</tr>`,
    )
    .join("");
  const list = (items, ordered) =>
    items.length
      ? `<${ordered ? "ol" : "ul"}>${items.map((x) => `<li>${noteText(x)}</li>`).join("")}</${ordered ? "ol" : "ul"}>`
      : "";
  const noteBlocks = [
    ["Open questions for the reviewer", spec.openQuestions, true],
    ["Locked (do not change)", spec.locked, false],
    ["Not shown by this sheet", spec.unsupportedByThisSheet, false],
  ].filter(([, items]) => items?.length);
  const noteBody = noteBlocks.map(([t, items, o]) => `<h3 class="tok">${t}</h3>${list(items, o)}`).join("");
  const bps = Object.entries(spec.breakpoints ?? {});
  const a = spec.approval;
  const geo = geometryModel(spec);
  const sections = [
    ["Colour", `<div class="sw">${swatches}</div>`],
    [
      "Type",
      scrollTable(
        "Typography tokens",
        `<tr><th>Token</th><th>Size / line</th><th>Weight</th><th>Tracking</th><th>Sample</th></tr>${typeRows}`,
      ),
    ],
    [
      "Space, radius, motion",
      scrollTable(
        "Spacing, radius and motion tokens",
        `<tr><th>Token</th><th>Value</th></tr>${kv(spec.space, "px")}${kv(spec.radius, "px")}${kv(spec.motion, "")}`,
      ),
    ],
    ...(geo ? [["Shape and radius", geometryHtml(spec, geo)]] : []),
    ["Components and states", matrix],
    [
      "Contrast",
      scrollTable(
        "Contrast results",
        `<tr><th>Pair</th><th>Used by</th>${themes.map((t) => `<th>${t}</th>`).join("")}</tr>${contrastRows}`,
      ),
    ],
    [
      "Responsive preview",
      `<div class="frame" style="width:${spec.breakpoints?.lg ?? 1200}px;max-width:100%"><div class="lay"><div>A</div><div>B</div><div>C</div></div></div>`,
    ],
    ...(noteBlocks.length ? [["Review notes", noteBody]] : []),
    [
      "Machine-readable contract",
      `<p>The JSON below is the source of truth for this sheet. Coding agents read it, not the markup. Check <code>approval.status</code> first.</p>`,
    ],
  ];
  const body = sections.map(([t, b], i) => section(i + 1, t, b)).join("\n");
  const html = `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.meta.name)} — design spec</title>
<style>${css}</style></head>
<body data-approval="${a.status}">
<div class="gridov" aria-hidden="true">${"<i></i>".repeat(12)}</div><div class="tip" role="presentation"></div>
<header class="top"><h1>${esc(spec.meta.name)}<br><span class="mono" style="font-weight:400">design spec ${esc(spec.meta.version)}</span></h1>
<div class="meta"><span class="badge" data-status="${a.status}">${a.status === "approved" ? "Approved" : a.status === "pending" ? "Pending approval" : "Changes requested"}</span>
${a.status === "approved" ? `<p class="mono">by ${esc(a.by)} · ${esc(a.at)}</p>` : ""}</div></header>
${a.status === "approved" ? "" : `<p class="gate"><strong>Gate:</strong> this spec is not approved. Do not start implementation until <code>approval.status</code> in the embedded JSON is <code>approved</code> with the user's own words recorded.</p>`}
<nav class="bar" aria-label="Sheet tools"><button class="sheet-btn" id="t-theme" aria-pressed="false"${themes.length > 1 ? "" : " disabled"}>Dark</button><button class="sheet-btn" id="t-grid" aria-pressed="false">Show Grid</button><button class="sheet-btn" id="t-inspect" aria-pressed="false">Inspect Specs</button>${bps.map(([k, v]) => `<button class="sheet-btn" data-w="${v}">${k} ${v}</button>`).join("")}</nav>
${body}
<script type="application/json" id="design-tokens">
${json}
</script>
<script>${RUNTIME}</script>
</body></html>
`;
  return html;
}

export function extract(html) {
  const m = html.match(/<script type="application\/json" id="design-tokens">\s*([\s\S]*?)\s*<\/script>/);
  if (!m) throw Error('No <script type="application/json" id="design-tokens"> block found');
  return JSON.parse(m[1]);
}

/** Verify a generated sheet: embedded JSON valid, numbers on the page match it, nothing external, gate shown. */
export function checkHtml(html) {
  const errors = [],
    warnings = [];
  let spec;
  try {
    spec = extract(html);
  } catch (e) {
    return { errors: [e.message], warnings, spec: null };
  }
  const v = validate(spec);
  errors.push(...v.errors);
  warnings.push(...v.warnings);
  if (errors.length) return { errors, warnings, spec };
  if (
    /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.test(html) ||
    /@import|url\(\s*["']?(?:https?:)?\/\//i.test(html) ||
    /<link\b[^>]*rel=["']?stylesheet/i.test(html)
  )
    errors.push("The sheet references an external resource; it must work from a double-click");
  if (/<script\b[^>]*\bsrc=/i.test(html)) errors.push("External script found");
  const status = html.match(/<body[^>]*data-approval="([^"]+)"/)?.[1];
  if (status !== spec.approval.status)
    errors.push(`Page approval marker (${status}) differs from the embedded JSON (${spec.approval.status})`);
  const expected = pairResults(spec);
  for (const [, token, ratio] of html.matchAll(/data-token="([^"]+)" data-ratio="([\d.]*)"/g)) {
    const pr = expected.find((r) => r.fg === token);
    if (!(token in spec.color)) errors.push(`Swatch ${token} is not in the JSON`);
    else if ((pr ? String(pr.results.light.ratio) : "") !== ratio)
      errors.push(
        `Swatch ${token} shows ${ratio || "no"} contrast but the JSON gives ${pr ? pr.results.light.ratio : "none"}`,
      );
  }
  for (const [, name, theme, ratio] of html.matchAll(
    /data-pair="([^"]+)" data-theme-of="([^"]+)" data-ratio="([\d.]+)"/g,
  )) {
    const row = expected.find((p) => esc(p.name) === name);
    if (!row || !row.results[theme]) errors.push(`Contrast row ${name} (${theme}) is not in the JSON`);
    else if (row.results[theme].ratio !== Number(ratio))
      errors.push(`Contrast ${name} (${theme}) shows ${ratio} but should be ${row.results[theme].ratio}`);
  }
  const geo = geometryModel(spec);
  const rowsOnPage = [
    ...html.matchAll(/data-geo-row="([^"]+)" data-eff="([\d.]+)" data-inline="([\d.]+)" data-status="(\w+)"/g),
  ];
  if (geo) {
    if (rowsOnPage.length !== geo.rows.length) errors.push("Shape section rows do not match the JSON");
    for (const [, id, eff, inline, status] of rowsOnPage) {
      const want = geo.rows.find((r) => r.id.replace(/&/g, "&amp;") === id);
      if (!want || String(want.eff) !== eff || String(want.inline) !== inline || want.status !== status)
        errors.push(`Shape row ${id} differs from the JSON (${eff}/${inline}/${status})`);
    }
    const nest = html.match(/data-geo-nest data-outer="([\d.]+)" data-padding="([\d.]+)" data-inner="([\d.]+)"/);
    if (!nest || `${geo.nest.outer},${geo.nest.padding},${geo.nest.inner}` !== nest.slice(1).join(","))
      errors.push("Nested radius figures differ from the JSON");
  } else if (/data-geo-row=/.test(html)) errors.push("Shape section present but the JSON has no button component");
  for (const r of expected)
    for (const [t, x] of Object.entries(r.results))
      if (x.grade === "FAIL") warnings.push(`Contrast ${r.name} (${t}) is ${x.ratio}:1, below 3:1`);
  // Deterministic regeneration catches missing rows/states and injected markup.
  if (html.replace(/\r\n/g, "\n") !== build(spec).replace(/\r\n/g, "\n"))
    errors.push("Sheet differs from the complete generated HTML; rebuild from JSON");
  if (html.length > 400 * 1024) warnings.push("Sheet is larger than 400 KB");
  return { errors, warnings, spec };
}

export function approve(spec, { by, quote, at }) {
  if (typeof by !== "string" || !by.trim() || typeof quote !== "string" || !quote.trim())
    throw Error("approve needs --by and --quote (the user's own words)");
  const pending = { ...spec, approval: { status: "pending" } };
  const result = validate(pending);
  if (result.errors.length) throw Error(result.errors.join("\n"));
  return { ...spec, approval: { status: "approved", by, at, quote, designHash: designHash(spec) } };
}
