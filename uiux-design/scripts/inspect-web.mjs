// Web CSS checks that need a little parsing: colours set through custom properties, small hit targets,
// and Chinese/Japanese/Korean typography. Candidates only; a real render decides.
import { contrastOnWhite } from "./inspect-extra.mjs";
import { tailwindRules } from "./inspect-tailwind.mjs";

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/;
const CJK_LANG = /^(zh|ja|ko)\b/i;
const CJK_FONT =
  /PingFang|Noto (Sans|Serif) (CJK|TC|SC|HK|JP|KR)|Source Han|Microsoft JhengHei|Microsoft YaHei|Hiragino|Heiti|Meiryo|Yu Gothic|Apple SD Gothic|Malgun|system-ui|-apple-system|思源|微軟正黑|蘋方|黑體|明體/i;
const HEADING =
  /\bh[1-6]\b|title|heading|display|hero|headline|caption|label|badge|chip|tag\b|btn|button|nav|logo|icon/i;
const TARGET =
  /\bbutton\b|\bbtn\b|(^|[\s,>+~])a(?=[\s.:#[,{]|$)|\[role=["']?button|input\[type=["']?(checkbox|radio)|icon-?button|\.close\b|toggle|switch/i;

const full = (h) => (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h.slice(0, 7)).toLowerCase();
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const px = (v) => {
  const m = /^(-?\d*\.?\d+)(px|rem|em)?$/.exec(v.trim());
  if (!m) return null;
  return m[2] === "rem" || m[2] === "em" ? Number(m[1]) * 16 : Number(m[1]);
};

/** CSS text of a file with its offset: whole stylesheets, or each <style> element in markup. */
function* sheets({ file, text }) {
  if (/\.(css|scss|less)$/i.test(file)) yield { css: text, offset: 0 };
  else if (/\.(html|vue|svelte)$/i.test(file))
    for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))
      yield { css: m[1], offset: m.index + m[0].indexOf(">") + 1 };
}
/** Innermost rule blocks: selector, declarations and the index of the selector start. */
function* blocks(css) {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    if (selector.startsWith("@")) continue;
    const decl = {};
    for (const d of m[2].matchAll(/([\w-]+)\s*:\s*([^;]+)/g)) decl[d[1].toLowerCase()] = d[2].trim();
    yield { selector, decl, index: m.index + m[0].indexOf(m[1].trim()) };
  }
}

/** Real CJK content, not a few sample glyphs: at least 20 characters and a tenth of the visible letters. */
function cjkText(file, text) {
  const visible = /\.(html|vue|svelte)$/i.test(file)
    ? text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]*>/g, " ")
    : /\.(m?[jt]sx?)$/i.test(file)
      ? text
      : "";
  const cjk = (visible.match(new RegExp(CJK.source, "g")) ?? []).length;
  const letters = (visible.match(/[A-Za-z]/g) ?? []).length + cjk;
  return cjk >= 20 && cjk >= letters / 10;
}

export function webRules(files, add) {
  // Custom properties: the first definition is usually :root (light theme); later ones are dark or scoped overrides.
  const vars = new Map();
  let cjkFontSeen = false;
  for (const f of files)
    for (const { css } of sheets(f)) {
      if (CJK_FONT.test(css)) cjkFontSeen = true;
      for (const m of css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{3,8})\b/gi))
        if (!vars.has(m[1])) vars.set(m[1], full(m[2]));
    }
  const resolve = (value) => {
    let v = value.trim();
    for (let i = 0; i < 4; i++) {
      const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)$/.exec(v);
      if (!m) break;
      v = vars.get(m[1]) ?? m[2]?.trim() ?? "";
    }
    return /^#[0-9a-f]{3,8}$/i.test(v) ? full(v) : null;
  };

  const cjkFiles = files.filter(({ file, text }) => cjkText(file, text));
  const declaredLang = files.map(({ text }) => /<html\b[^>]*\blang=["']?([\w-]+)/i.exec(text)?.[1]).filter(Boolean);
  const cjkProject = cjkFiles.length > 0 || declaredLang.some((l) => CJK_LANG.test(l));
  let fontFamilySeen = null;

  for (const f of files) {
    const { file, text } = f;
    const htmlLang = /<html\b[^>]*\blang=["']?([\w-]+)/i.exec(text)?.[1];
    if (htmlLang && !CJK_LANG.test(htmlLang) && cjkText(file, text))
      add(
        "cjk-lang-mismatch",
        {
          severity: "worth-fixing",
          title: "Chinese, Japanese or Korean text on a page declared as another language",
          why: "Screen readers read it with the wrong voice, and browsers pick the wrong fonts and line-breaking rules for it.",
          fix: 'Set lang to the main language (for example lang="zh-Hant-TW"), and lang on passages in other languages.',
        },
        file,
        lineOf(text, text.search(/<html\b/i)),
      );
    for (const { css, offset } of sheets(f))
      for (const { selector, decl, index } of blocks(css)) {
        const line = lineOf(text, offset + index);
        if (decl["font-family"] || decl.font) fontFamilySeen ??= { file, line };
        if (decl.color && /var\(/.test(decl.color) && !decl.background && !decl["background-color"]) {
          const hex = resolve(decl.color);
          if (hex && contrastOnWhite(hex) < 3)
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
              `${decl.color} = ${hex}`,
            );
        }
        if (TARGET.test(selector)) {
          const size = (k) => (decl[k] ? px(decl[k]) : null);
          const h = size("min-height") ?? size("height");
          const w = size("min-width") ?? size("width");
          const small = [h, w].filter((v) => v !== null && v > 0 && v < 24);
          if (small.length && !decl.padding && !/inline/.test(decl.display ?? ""))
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
              `${selector.split(",")[0].trim()} ${Math.min(...small)}px`,
            );
        }
        if (!cjkProject) continue;
        if (/italic|oblique/i.test(decl["font-style"] ?? ""))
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
        const ls = decl["letter-spacing"];
        if (ls && /^-/.test(ls.trim()) && Number.parseFloat(ls) !== 0)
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
            `${selector.split(",")[0].trim()} ${ls}`,
          );
        const lh = decl["line-height"];
        const fs = decl["font-size"] ? px(decl["font-size"]) : null;
        if (
          lh &&
          /^\d*\.?\d+$/.test(lh.trim()) &&
          !HEADING.test(selector) &&
          (fs === null || fs <= 20) &&
          Number(lh) < 1.5
        )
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
            `${selector.split(",")[0].trim()} ${lh}`,
          );
      }
  }
  const tw = tailwindRules(files, add, { cjkProject });
  if (tw.motion && !tw.reduced && !files.some(({ text }) => /prefers-reduced-motion/i.test(text)))
    add("no-reduced-motion", {
      severity: "fix-first",
      title: "Animations ignore the reduced-motion setting",
      why: "People who get motion sickness turn this OS setting on; the interface should respect it.",
      fix: "Add a @media (prefers-reduced-motion: reduce) block that removes or shortens movement (in Tailwind: motion-reduce: variants).",
    });
  if (cjkProject && fontFamilySeen && !cjkFontSeen)
    add(
      "cjk-no-font",
      {
        severity: "nice-to-have",
        title: "No Chinese, Japanese or Korean font in the font stacks",
        why: "The browser falls back to whatever the system has, so the same page looks different on Windows, Mac and phones, and the Latin and CJK glyphs may not match.",
        fix: 'Add CJK fonts after the Latin ones, for example "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif.',
      },
      fontFamilySeen.file,
      fontFamilySeen.line,
    );
}
