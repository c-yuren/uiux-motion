import { crowdedPadding } from "./geometry-core.mjs";
import { tags } from "./inspect-mobile.mjs";
// Additional deterministic checks: contrast, labels and icon-only buttons on the web, plus mobile/desktop toolkits.
// Each rule only reports a candidate; a human or a real render decides whether it is a problem.

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrastOnWhite = (hex) => 1.05 / (lum(hex) + 0.05);
const full = (h) => (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h.slice(0, 7)).toLowerCase();
// The call that starts on line i: lines until its parentheses balance (at most 6), plus one for chained modifiers.
const callText = (lines, i) => {
  let depth = 0,
    out = [];
  for (let k = i; k < Math.min(lines.length, i + 6); k++) {
    out.push(lines[k]);
    for (const c of lines[k]) depth += c === "(" ? 1 : c === ")" ? -1 : 0;
    if (depth <= 0) {
      if (lines[k + 1]?.trim().startsWith(".")) out.push(lines[k + 1]);
      break;
    }
  }
  return out.join("\n");
};
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

const FAMILY = [
  [/\.swift$/i, "swift"],
  [/\.kt$/i, "kotlin"],
  [/\.dart$/i, "flutter"],
];
const family = (file) => FAMILY.find(([rx]) => rx.test(file))?.[1];

const MOTION = {
  swift: [
    /\bwithAnimation\b|\.animation\(|\.transition\(/,
    /accessibilityReduceMotion|isReduceMotionEnabled/,
    "Read @Environment(\\.accessibilityReduceMotion) and skip or shorten the animation.",
  ],
  kotlin: [
    /animate\w*AsState|AnimatedVisibility|ObjectAnimator|ValueAnimator/,
    /ANIMATOR_DURATION_SCALE|animator_duration_scale|ReduceMotion/i,
    "Respect the system animation scale (Settings.Global.ANIMATOR_DURATION_SCALE) and skip movement when it is 0.",
  ],
  flutter: [
    /AnimationController|Animated[A-Z]\w+\(|\bHero\(/,
    /disableAnimations|accessibleNavigation/,
    "Check MediaQuery.of(context).disableAnimations and skip or shorten the animation.",
  ],
};
const LABEL = {
  swift: [
    /\bImage\((?!decorative)/,
    /accessibilityLabel|accessibilityHidden/,
    "Add .accessibilityLabel(...) (or .accessibilityHidden(true) if decorative).",
  ],
  kotlin: [
    /\b(Icon|Image)\(/,
    /contentDescription/,
    "Give it a contentDescription, or set it to null only when purely decorative.",
  ],
  flutter: [
    /\bImage\.(asset|network|file)\(|\bIconButton\(/,
    /semanticLabel|tooltip|Semantics\(|excludeFromSemantics/,
    "Add semanticLabel (images) or tooltip (icon buttons).",
  ],
};
const SMALL = {
  swift: /\.font\(\.system\(size:\s*(\d+(?:\.\d+)?)/,
  kotlin: /fontSize\s*=\s*(\d+(?:\.\d+)?)\.sp/,
  flutter: /fontSize:\s*(\d+(?:\.\d+)?)/,
};
const NATIVE_COLOR = {
  swift: /Color\(red:\s*([\d.]+),\s*green:\s*([\d.]+),\s*blue:\s*([\d.]+)/g,
  kotlin: /Color\(0x[0-9a-f]{2}([0-9a-f]{6})\)/gi,
  flutter: /Color\(0x[0-9a-f]{2}([0-9a-f]{6})\)/gi,
};

export function extraRules(files, add) {
  const motionFiles = {},
    reducedFamilies = new Set(),
    nativeColors = new Map();
  for (const { file, text } of files) {
    const fam = family(file);
    if (/\.(css|scss|less|html|vue|svelte|tsx|jsx)$/i.test(file)) {
      for (const m of text.matchAll(/(^|[;{\s])color\s*:\s*(#[0-9a-f]{3,8})\b([^;}\n]*)/gi)) {
        const hex = full(m[2]);
        const block = text.slice(text.lastIndexOf("{", m.index) + 1, text.indexOf("}", m.index));
        if (/background/i.test(block)) continue;
        const ratio = contrastOnWhite(hex);
        if (ratio < 3)
          add(
            "low-contrast-text",
            {
              severity: "worth-fixing",
              title: "Some text colours are very light",
              why: "Text below about 3:1 contrast against a white background (the recommendation is 4.5:1) is hard to read, especially for small text and in sunlight. Dark or tinted backgrounds are not checked here.",
              fix: "Darken the colour until it reaches at least 4.5:1, or make the text larger and bolder.",
            },
            file,
            lineOf(text, m.index),
          );
      }
      for (const m of text.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/gi))
        if (Number(m[1]) < 12)
          add(
            "small-text",
            {
              severity: "nice-to-have",
              title: "Very small text",
              why: "Text under 12px is hard to read and does not scale well for people who need larger type.",
              fix: "Use at least 12px (14px or more for body copy), preferably in rem.",
            },
            file,
            lineOf(text, m.index),
          );
      for (const rule of text.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
        const get = (name) => rule[2].match(new RegExp(`(?:^|;|\\s)${name}\\s*:\\s*([^;}]+)`, "i"))?.[1];
        const hit = crowdedPadding({ radius: get("border-radius"), padding: get("padding"), height: get("height") });
        if (hit)
          add(
            "radius-crowds-content",
            {
              severity: "nice-to-have",
              title: "Padding is tight against the corner radius",
              why: `Side padding (${hit.inline}px) is less than three quarters of the effective radius (${hit.effective}px), so text or an icon hugs the curve and looks off-centre.`,
              fix: `Raise side padding to about ${hit.min}px or more, or reduce the radius. See modules/visual/geometry.md.`,
            },
            file,
            lineOf(text, rule.index + rule[0].indexOf("{")),
          );
      }
      if (/\.(html|vue|svelte|tsx|jsx)$/i.test(file)) {
        for (const t of tags(text, "input")) {
          const attrs = t.attrs;
          if (
            t.spread ||
            /type=["']?(hidden|submit|button|reset|image)\b/i.test(attrs) ||
            /aria-label(ledby)?=|\btitle=/i.test(attrs)
          )
            continue;
          const before = text.slice(Math.max(0, t.index - 300), t.index);
          const wrapped = before.lastIndexOf("<label") > before.lastIndexOf("</label");
          const id = attrs.match(/\bid=["']([^"']+)["']/)?.[1];
          const forLabel = id && new RegExp(`(for|htmlFor)=["']${id}["']`).test(text);
          if (!wrapped && !forLabel)
            add(
              "input-no-label",
              {
                severity: "fix-first",
                title: "Form fields without a label",
                why: "Without a label, screen readers announce just 'edit text', and a placeholder disappears as soon as someone types.",
                fix: "Add a visible <label for=...> (or wrap the input), or an aria-label if the design has no visible text.",
              },
              file,
              lineOf(text, t.index),
            );
        }
        for (const m of text.matchAll(
          /<button\b([^>]*)>\s*<(svg|i|img)\b[^>]*>(?:(?!<\/button>)[\s\S])*?<\/button>/gi,
        )) {
          if (
            /aria-label|title=/i.test(m[1]) ||
            /<\/(svg|i)>\s*[^<\s]/i.test(m[0]) ||
            />[^<\s][^<]*<\/button>/.test(m[0])
          )
            continue;
          add(
            "icon-button-no-name",
            {
              severity: "fix-first",
              title: "Icon-only buttons without a name",
              why: "Screen readers announce just 'button', so people cannot tell what it does.",
              fix: 'Add aria-label="..." (and a tooltip for sighted users).',
            },
            file,
            lineOf(text, m.index),
          );
        }
      }
    }
    if (!fam) continue;
    const [motion, reduced, motionFix] = MOTION[fam];
    if (motion.test(text)) (motionFiles[fam] ??= []).push(file);
    if (reduced.test(text)) reducedFamilies.add(fam);
    const lines = text.split(/\r?\n/);
    const [labelRx, okRx, labelFix] = LABEL[fam];
    lines.forEach((l, i) => {
      if (labelRx.test(l) && !okRx.test(callText(lines, i)))
        add(
          "native-no-label",
          {
            severity: "worth-fixing",
            title: "Images or icon buttons that may have no accessible name",
            why: "Screen reader users hear nothing useful. This is a candidate list: ignore items that are decorative or already labelled nearby.",
            fix: labelFix,
          },
          file,
          i + 1,
        );
      const s = l.match(SMALL[fam]);
      if (s && Number(s[1]) < 12)
        add(
          "small-text",
          {
            severity: "nice-to-have",
            title: "Very small text",
            why: "Text under 12 points is hard to read and ignores the user's text size setting when it is fixed.",
            fix: "Use the platform's text styles (Dynamic Type, sp units, TextTheme) and a minimum of 12.",
          },
          file,
          i + 1,
        );
    });
    for (const m of text.matchAll(NATIVE_COLOR[fam])) {
      const key = fam === "swift" ? [m[1], m[2], m[3]].join(",") : m[1].toLowerCase();
      if (!nativeColors.has(key)) nativeColors.set(key, []);
      nativeColors.get(key).push({ file, line: lineOf(text, m.index) });
    }
    if (fam === "swift" || fam === "kotlin" || fam === "flutter") motionFiles[fam + ":fix"] = motionFix;
  }
  for (const fam of Object.keys(MOTION))
    if (motionFiles[fam]?.length && !reducedFamilies.has(fam))
      add(
        "no-reduced-motion-" + fam,
        {
          severity: "fix-first",
          title: `Animations ignore the system reduce-motion setting (${fam})`,
          why: "People who get motion sickness turn this setting on; the app should respect it.",
          fix: motionFiles[fam + ":fix"],
        },
        motionFiles[fam][0],
        null,
      );
  if (nativeColors.size > 12)
    add("color-sprawl-native", {
      severity: "worth-fixing",
      title: `Many one-off colours (${nativeColors.size} distinct)`,
      why: "Colours defined inline instead of in a theme drift apart and make restyling slow.",
      fix: "Move them into the platform theme (Asset catalog, MaterialTheme, ThemeData) and reference those.",
    });
}
