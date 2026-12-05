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
