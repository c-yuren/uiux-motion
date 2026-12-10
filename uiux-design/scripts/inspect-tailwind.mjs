// Tailwind utility classes: the same problems the CSS rules find, written as classes in markup.
// Only runs when the project shows Tailwind (config, @tailwind / @import "tailwindcss", CDN or a tailwind import),
// so plain class names such as "italic" in other projects are not misread. Candidates only.

const LIGHT = /^text-(gray|slate|zinc|neutral|stone)-(50|100|200|300|400)$/;
const DARK_BG = /^bg-(black|(\w+)-(500|600|700|800|900|950))$|^bg-\[#?(0|1|2|3)/;
const SMALL = /^(h|w|size|min-h|min-w)-(0|0\.5|1|1\.5|2|2\.5|3|3\.5|4|5|\[(\d+)px\])$/;
const FOCUS_RING =
  /(^|:)(ring|outline|border|shadow)(-|$)|focus(-visible|-within)?:(ring|outline(?!-none)|border|shadow|bg|underline)/;
const MOTION = /^(transition(-\w+)?|animate-(spin|ping|pulse|bounce|\w+))$/;
const HEADING_TAG = /^(h[1-6]|button|a|label|th|nav|header)$/i;

const lineOf = (text, index) => text.slice(0, index).split("\n").length;
export const usesTailwind = (files) =>
  files.some(
    ({ file, text }) =>
      /tailwind\.config\.(m?[jt]s|cjs)$/i.test(file) ||
      /@tailwind\s+(base|components|utilities)|@import\s+["']tailwindcss|cdn\.tailwindcss\.com|from\s+["']tailwindcss|require\(["']tailwindcss/.test(
        text,
      ),
  );

/** Class lists in markup with the tag they sit on: class=, className=, and string literals inside cn/clsx/cva/twMerge. */
export function* classLists(text) {
  const rx =
    /\bclass(?:Name)?\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*`([^`]*)`\s*\})|\b(?:cn|clsx|classnames|twMerge|cva)\(([^)]*)\)/g;
  for (const m of text.matchAll(rx)) {
    const raw = m[1] ?? m[2] ?? m[3] ?? [...(m[4] ?? "").matchAll(/["'`]([^"'`]*)["'`]/g)].map((x) => x[1]).join(" ");
    const open = text.lastIndexOf("<", m.index);
    const tag = open >= 0 && text.indexOf(">", open) >= m.index ? /^<([\w.-]+)/.exec(text.slice(open))?.[1] : null;
    yield { classes: raw.split(/\s+/).filter(Boolean), tag, index: m.index };
  }
}

export function tailwindRules(files, add, { cjkProject }) {
  if (!usesTailwind(files)) return { motion: false, reduced: false };
  let motion = false,
    reduced = false;
  for (const { file, text } of files) {
    if (!/\.(html|vue|svelte|[jt]sx|astro)$/i.test(file)) continue;
    for (const { classes, tag, index } of classLists(text)) {
      const base = classes.filter((c) => !c.includes(":"));
      const line = lineOf(text, index);
      if (classes.some((c) => /^motion-(reduce|safe):/.test(c))) reduced = true;
      if (base.some((c) => MOTION.test(c))) motion = true;
      const light = base.find((c) => LIGHT.test(c));
      if (light && !base.some((c) => DARK_BG.test(c)))
        add(
          "low-contrast-text",
          {
            severity: "worth-fixing",
            title: "Some text colours are very light",
            why: "Text below about 3:1 contrast against a white background (the recommendation is 4.5:1) is hard to read, especially for small text and in sunlight. Dark or tinted backgrounds are not checked here.",
            fix: "Darken the colour until it reaches at least 4.5:1, or make the text larger and bolder.",
          },
          file,
          line,
          light,
        );
      const control = /^(button|a|summary)$/i.test(tag ?? "") || /role=["']button/.test(text.slice(index - 200, index));
      const small = base.find((c) => SMALL.test(c));
      if (control && small && !base.some((c) => /^(min-h|min-w)-/.test(c) && !SMALL.test(c)))
        add(
          "small-target",
          {
            severity: "worth-fixing",
            title: "Tap and click targets that are very small",
            why: "Controls under 24px are easy to miss with a finger or an unsteady hand (WCAG 2.2 asks for at least 24px; 44px is the comfortable touch size).",
            fix: "Give the control a min-height and min-width of at least 24px (44px on touch screens), growing the hit area with padding if the icon must stay small.",
          },
          file,
          line,
          `<${tag}> ${small}`,
        );
      if (
        classes.some((c) => /(^|:)outline-none$/.test(c)) &&
        !classes.some((c) => FOCUS_RING.test(c) && !/outline-none/.test(c))
      )
        add(
          "focus-removed",
          {
            severity: "fix-first",
            title: "Keyboard focus is invisible",
            why: "The outline is removed and no replacement focus style exists, so keyboard users cannot see where they are.",
            fix: "Add one shared :focus-visible ring, or stop removing the outline.",
          },
          file,
          line,
          "outline-none",
        );
      if (base.includes("transition-all"))
        add(
          "transition-all",
          {
            severity: "worth-fixing",
            title: "Transitions animate every property",
            why: "`transition: all` also animates layout properties, which can jank and produces surprising effects when styles change.",
            fix: "List only the properties that should animate (usually opacity, transform, colors).",
          },
          file,
          line,
        );
      const tiny = base.find((c) => /^text-\[(\d+(?:\.\d+)?)px\]$/.test(c) && Number(/\d+(\.\d+)?/.exec(c)[0]) < 12);
      if (tiny)
        add(
          "small-text",
          {
            severity: "nice-to-have",
            title: "Very small text",
            why: "Text under 12px is hard to read and does not scale well for people who need larger type.",
            fix: "Use at least 12px (14px or more for body copy), preferably in rem.",
          },
          file,
          line,
        );
      if (!cjkProject) continue;
      if (base.includes("italic"))
        add(
          "cjk-italic",
          {
            severity: "worth-fixing",
            title: "Italic on Chinese, Japanese or Korean text",
            why: "These scripts have no italic; browsers slant the glyphs artificially, which looks broken and is harder to read.",
            fix: "Use weight, colour, a different typeface or emphasis marks (text-emphasis) instead, and keep italic for Latin text only, for example with :lang(en).",
          },
          file,
          line,
        );
      const tight = base.find((c) => /^tracking-(tighter|tight|\[-)/.test(c));
      if (tight)
        add(
          "cjk-negative-tracking",
          {
            severity: "worth-fixing",
            title: "Negative letter-spacing on a page with Chinese, Japanese or Korean text",
            why: "These characters are designed to sit on a full square; tightening them makes strokes collide and reading slower.",
            fix: "Remove negative letter-spacing for CJK text (0 to 0.05em is typical), and scope any tightening to Latin headings.",
          },
          file,
          line,
          tight,
        );
      const lead = base.find((c) => /^leading-(none|tight|snug)$/.test(c));
      if (lead && !HEADING_TAG.test(tag ?? "") && !base.some((c) => /^text-(xl|[2-9]xl)$/.test(c)))
        add(
          "cjk-tight-leading",
          {
            severity: "nice-to-have",
            title: "Tight line height for Chinese, Japanese or Korean body text",
            why: "Dense characters need more space between lines than Latin text; below about 1.5 paragraphs become a wall of text.",
            fix: "Use a line-height of about 1.6 to 1.8 for body text (headings can be tighter).",
          },
          file,
          line,
          lead,
        );
    }
  }
  return { motion, reduced };
}
