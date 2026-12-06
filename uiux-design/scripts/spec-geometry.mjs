// "Shape and radius" section of the spec sheet: derived from the tokens, so it can never disagree with them.
import { crowdedPadding, paddingInline, px } from "./geometry-core.mjs";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (spec, v) =>
  typeof v === "string"
    ? v.replace(/\{([a-z][a-z0-9.-]*)\}/g, (_, t) => `${spec.space?.[t] ?? spec.radius?.[t] ?? NaN}px`)
    : v;

/** Facts shown (and re-verified by `check`): radius vs padding rows, icon proportion, concentric nesting. */
export function geometryModel(spec) {
  const btn = spec.components.find((c) => c.type === "button");
  if (!btn) return null;
  const d = btn.states.default;
  const h = px(num(spec, d.height ?? "40px"));
  const inline = paddingInline(num(spec, d.padding ?? "0 16px"));
  if (Number.isNaN(h) || Number.isNaN(inline)) return null;
  const radii = [...Object.entries(spec.radius ?? {}).map(([k, v]) => [k, v]), ["pill", 999]];
  const row = (id, r, padding, example) => {
    const hit = crowdedPadding({ radius: `${r}px`, padding: `${padding}px`, height: `${h}px` });
    const eff = Math.min(r >= 999 ? h / 2 : r, h / 2);
    return {
      id,
      radius: r,
      eff,
      inline: padding,
      min: Math.ceil(eff * 0.75),
      status: hit ? "tight" : "ok",
      example: !!example,
    };
  };
  const rows = radii.map(([k, r]) => row(k, r, inline));
  rows.push(row("pill (counter-example)", 999, Math.max(1, Math.floor((h / 2) * 0.4)), true));
  const glyph = Math.round(h * 0.55);
  const R = Math.max(16, ...Object.values(spec.radius ?? {}));
  const p = Object.values(spec.space ?? {}).find((v) => v >= 8) ?? 8;
  return {
    component: btn.id,
    label: btn.label,
    height: h,
    rows,
    icon: { size: h, glyph, ratio: Math.round((glyph / h) * 100) },
    nest: { outer: R, padding: p, inner: Math.max(R - p, 0), naive: R },
  };
}

export function geometryHtml(spec, m) {
  const id = m.component;
  const btn = (r, pad, extra = "") =>
    `<span data-c="${id}" data-static tabindex="-1" role="presentation" style="${esc(`border-radius:${r}px;padding:0 ${pad}px;display:inline-flex;align-items:center;${extra}`)}">${esc(m.label)}</span>`;
  const rows = m.rows
    .map(
      (r) =>
        `<tr data-geo-row="${esc(r.id)}" data-eff="${r.eff}" data-inline="${r.inline}" data-status="${r.status}"><td class="tok">${esc(r.id)}</td><td><div class="stage">${btn(r.radius, r.inline)}</div></td><td class="v">radius ${r.radius >= 999 ? "pill" : r.radius + "px"} → effective ${r.eff}px</td><td class="v">side padding ${r.inline}px (min ${r.min}px)</td><td class="v">${r.status === "ok" ? "OK" : r.example ? "TIGHT, shown as a counter-example" : "TIGHT, raise padding or reduce radius"}</td></tr>`,
    )
    .join("");
  const g = m.icon.glyph;
  const svg = `<svg width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
  const iconBtn = (r) =>
    `<span data-c="${id}" data-static tabindex="-1" role="presentation" style="${esc(`border-radius:${r}px;padding:0;width:${m.icon.size}px;height:${m.icon.size}px;display:inline-grid;place-items:center`)}">${svg}</span>`;
  const mdRadius = Object.values(spec.radius ?? {})[0] ?? 4;
  const n = m.nest;
  const box = (r) =>
    `style="${esc(`border-radius:${r}px;padding:${n.padding}px;background:var(--color-raised);border:1px solid var(--color-line);display:inline-block`)}"`;
  const inner = (r) => `style="${esc(`border-radius:${r}px;background:var(--color-accent);width:72px;height:40px`)}"`;
  return `<h3 class="tok">Radius against side padding (${esc(id)}, height ${m.height}px)</h3>
<p class="note">Text must clear the curve: side padding of at least three quarters of the effective radius (the radius, capped at half the height).</p>
<div class="table-scroll" tabindex="0" role="region" aria-label="Radius and padding examples"><table data-geo><tr><th>Radius</th><th>Sample</th><th>Radius</th><th>Padding</th><th>Result</th></tr>${rows}</table></div>
<h3 class="tok" style="margin-top:32px">Icon-only control</h3>
<p class="note">Icon ≈ 50–60% of the container, centred optically.</p>
<div class="stage" data-geo-icon data-glyph="${g}" data-size="${m.icon.size}" style="display:flex;gap:16px;align-items:center">${iconBtn(999)}${iconBtn(mdRadius)}<span class="mono">icon ${g}px in ${m.icon.size}px = ${m.icon.ratio}%</span></div>
<h3 class="tok" style="margin-top:32px">Nested radii</h3>
<p class="note">Inner radius = outer radius − padding (${n.outer} − ${n.padding} = ${n.inner}px). The outer radius here is the largest radius token, or 16px if the tokens are smaller, so the effect is visible. Equal radii on nested shapes look pinched.</p>
<div class="stage" data-geo-nest data-outer="${n.outer}" data-padding="${n.padding}" data-inner="${n.inner}" style="display:flex;gap:32px;align-items:flex-end"><div><span ${box(n.outer)}><div ${inner(n.inner)}></div></span><div class="mono">concentric: inner ${n.inner}px</div></div><div><span ${box(n.outer)}><div ${inner(n.naive)}></div></span><div class="mono">equal radii: inner ${n.naive}px (avoid)</div></div></div>`;
}
