// Radius against padding: does the text or icon inside a rounded control clear the curve?
export const px = (v) => {
  const m = /^(-?\d*\.?\d+)(px)?$/.exec(String(v).trim());
  return m ? Number(m[1]) : NaN;
};
export const paddingInline = (value) => {
  const n = String(value).trim().split(/\s+/).map(px);
  if (!n.length || n.length > 4 || n.some(Number.isNaN)) return NaN;
  return n.length === 4 ? Math.min(n[1], n[3]) : n.length === 1 ? n[0] : n[1];
};
const effectiveRadius = (radius, height) => {
  const first = String(radius)
    .trim()
    .split(/[\s/]+/)[0];
  const half = Number.isNaN(height) ? NaN : height / 2;
  if (first === "50%" || px(first) >= 999) return half;
  const r = px(first);
  return Number.isNaN(r) ? NaN : Number.isNaN(half) ? r : Math.min(r, half);
};
/** Returns {effective, inline, min} when inline padding is tighter than 75% of the effective radius, else null. */
export function crowdedPadding({ radius, padding, height }) {
  if (!radius || !padding) return null;
  const effective = effectiveRadius(radius, px(height ?? ""));
  const inline = paddingInline(padding);
  if (Number.isNaN(effective) || Number.isNaN(inline) || effective < 8 || inline <= 0) return null;
  const min = Math.ceil(effective * 0.75);
  return inline < min ? { effective, inline, min } : null;
}

/** Corner of a rounded child inside a rounded parent: the child should be concentric (outer radius minus the gap). */
export function nestedRadius({ outer, gap, inner }) {
  if (![outer, gap, inner].every(Number.isFinite) || outer <= 0 || inner < 0) return null;
  if (gap >= outer) return null; // far enough from the curve that the inner radius is unconstrained
  const expected = Math.max(outer - gap, 0);
  if (inner > expected + 2) return { kind: "pinched", expected };
  if (inner === 0 && gap < outer * 0.29) return { kind: "pokes", expected };
  return null;
}

/** Smallest of the four sides of a padding shorthand, in px (NaN if not numeric). */
export const minPadding = (value) => {
  const n = String(value).trim().split(/\s+/).map(px);
  if (!n.length || n.length > 4 || n.some(Number.isNaN)) return NaN;
  const [t, r = t, b = t, l = r] = n;
  return Math.min(t, r, b, l);
};
export const borderWidth = (border, width) => {
  const w = width ?? /^\s*(\d*\.?\d+)px\b/.exec(border ?? "")?.[1] ?? "0";
  const v = px(w);
  return Number.isNaN(v) ? 0 : v;
};
export const firstRadius = (value) => {
  const first = String(value ?? "")
    .trim()
    .split(/[\s/]+/)[0];
  const v = px(first);
  return first === "" || Number.isNaN(v) || v >= 999 ? NaN : v;
};
