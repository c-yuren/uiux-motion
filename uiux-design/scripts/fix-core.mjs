// Low-risk fixes for a few check findings. Default is a preview (a diff); files change only with --apply.
// Skips protected files and files with uncommitted edits. Anything needing judgement stays a finding.

const FOCUS = `:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}`;
const REDUCE = `@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`;

export const FIXABLE = {
  "focus-removed": "Add one shared :focus-visible outline",
  "no-reduced-motion": "Add a prefers-reduced-motion block that stops movement",
  "zoom-blocked": "Remove user-scalable=no and maximum-scale=1 from the viewport tag",
};

const styleTarget = (files, prefer) => {
  const sheets = files.filter((f) => /\.css$/i.test(f.file));
  const inline = files.filter((f) => /\.html$/i.test(f.file) && /<\/style>/i.test(f.text));
  const pick = (list) => list.find((f) => prefer.includes(f.file)) ?? list[0];
  return pick(sheets) ?? pick(inline) ?? null;
};
const appendCss = (f, css) =>
  /\.css$/i.test(f.file)
    ? f.text.replace(/\s*$/, "\n\n" + css + "\n")
    : f.text.replace(/<\/style>/i, "\n" + css.replace(/^/gm, "  ") + "\n</style>");

/**
 * Plan fixes for the chosen finding ids. files: [{file, text}]; blocked: set of paths not to touch.
 * Returns { edits: [{file, before, after, reason}], skipped: [{id, reason}] }.
 */
export function planFixes(findings, files, blocked, ids) {
  const byFile = new Map(files.map((f) => [f.file, { ...f }]));
  const edits = new Map();
  const skipped = [];
  const touch = (file, after, reason) => {
    const cur = byFile.get(file);
    if (!edits.has(file)) edits.set(file, { file, before: cur.text, after: cur.text, reasons: [] });
    const e = edits.get(file);
    e.after = after;
    e.reasons.push(reason);
    cur.text = after;
  };
  for (const f of findings.filter((x) => ids.includes(x.id))) {
    if (!FIXABLE[f.id]) {
      skipped.push({ id: f.id, reason: "needs a judgement call, so it is left for you" });
      continue;
    }
    const where = f.where.map((w) => w.file).filter(Boolean);
    if (f.id === "zoom-blocked") {
      for (const file of new Set(where)) {
        if (blocked.has(file)) {
          skipped.push({ id: f.id, reason: `${file} is protected or has uncommitted edits` });
          continue;
        }
        const text = byFile.get(file).text.replace(
          /(<meta\b[^>]*name=["']viewport["'][^>]*content=["'])([^"']*)/i,
          (m, head, c) =>
            head +
            c
              .split(",")
              .map((s) => s.trim())
              .filter((s) => !/^(user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?)$/i.test(s))
              .join(", "),
        );
        touch(file, text, FIXABLE[f.id]);
      }
      continue;
    }
    const candidates = [...byFile.values()].filter((x) => !blocked.has(x.file));
    // One shared stylesheet if the project has one; otherwise each standalone page that needs it.
    const sheet = styleTarget(
      candidates.filter((x) => /\.css$/i.test(x.file)),
      where,
    );
    const pages = candidates.filter(
      (x) =>
        /\.html$/i.test(x.file) &&
        /<\/style>/i.test(x.text) &&
        (f.id === "focus-removed" ? where.includes(x.file) : /\b(animation|transition)\s*:/i.test(x.text)),
    );
    const targets = sheet ? [sheet] : pages;
    for (const file of where.filter((x) => blocked.has(x)))
      skipped.push({ id: f.id, reason: `${file} is protected or has uncommitted edits, so it was not changed` });
    if (!targets.length) {
      skipped.push({ id: f.id, reason: "no stylesheet or <style> element that is safe to edit" });
      continue;
    }
    for (const target of targets) {
      const current = byFile.get(target.file).text;
      if (f.id === "focus-removed" && /:focus-visible\s*\{[^}]*outline\s*:\s*2px solid currentColor/.test(current))
        continue;
      if (f.id === "no-reduced-motion" && /prefers-reduced-motion/.test(current)) continue;
      touch(target.file, appendCss(byFile.get(target.file), f.id === "focus-removed" ? FOCUS : REDUCE), FIXABLE[f.id]);
    }
  }
  return { edits: [...edits.values()], skipped };
}

/** A plain line diff for preview: removed and added lines with line numbers, trimmed to changed regions. */
export function previewDiff({ file, before, after }) {
  const a = before.split("\n"),
    b = after.split("\n");
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1,
    endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) (endA--, endB--);
  const range = (end) => (end < start ? `${start},0` : `${start + 1},${end - start + 1}`);
  const out = [`--- ${file}`, `+++ ${file}`, `@@ -${range(endA)} +${range(endB)} @@`];
  for (let i = start; i <= endA; i++) out.push("-" + a[i]);
  for (let i = start; i <= endB; i++) out.push("+" + b[i]);
  return out.join("\n");
}
