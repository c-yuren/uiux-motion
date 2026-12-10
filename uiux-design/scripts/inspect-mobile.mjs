// Android layout XML and React Native checks. Candidates only; they never prove a defect.
import { contrastOnWhite } from "./inspect-extra.mjs";

export const isReactNative = (text) => /from\s+['"]react-native['"]|require\(\s*['"]react-native['"]\s*\)/.test(text);
const isAndroidLayout = (file) => /\.xml$/i.test(file) && /(^|\/)res\/layout[^/]*\//.test(file);
/** Iterate JSX/HTML start tags named `names`; the end `>` is found outside {...} so arrow functions do not cut it short. */
export function* tags(text, names) {
  const start = new RegExp(`(?<![\\w.$])<(${names})(?=[\\s/>])`, "g");
  for (let m; (m = start.exec(text)); ) {
    let depth = 0,
      i = m.index + m[0].length;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth <= 0) break;
    }
    const attrs = text.slice(m.index + m[0].length, i);
    yield { name: m[1], attrs, index: m.index, spread: /\{\s*\.\.\./.test(attrs) };
  }
}
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const attr = (attrs, name) => attrs.match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`))?.[1];
const hexFull = (h) =>
  (h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h.slice(0, 7)).toLowerCase();

const LABEL = (fix) => ({
  severity: "worth-fixing",
  title: "Images or icon buttons that may have no accessible name",
  why: "Screen reader users hear nothing useful. This is a candidate list: ignore items that are decorative or already labelled nearby.",
  fix,
});
const SMALL = (unit) => ({
  severity: "nice-to-have",
  title: "Very small text",
  why: `Text under 12${unit} is hard to read.`,
  fix: "Use at least 12 (14 or more for body copy).",
});
const LIGHT = {
  severity: "worth-fixing",
  title: "Some text colours are very light",
  why: "Text below about 3:1 contrast against a white background (the recommendation is 4.5:1) is hard to read. Dark or tinted backgrounds are not checked here.",
  fix: "Darken the colour until it reaches at least 4.5:1, or make the text larger and bolder.",
};
const NOLABEL = (fix) => ({
  severity: "fix-first",
  title: "Form fields without a label",
  why: "Without a label, screen readers announce just 'edit text', and a hint or placeholder disappears as soon as someone types.",
  fix,
});

export function mobileRules(files, add) {
  const colors = new Set();
  let rnMotion = null,
    rnReduced = false;
  for (const { file, text } of files) {
    if (isAndroidLayout(file)) {
      for (const m of text.matchAll(/<([A-Za-z][\w.]*)\b([^>]*)>/g)) {
        const [, tag, a] = m,
          line = lineOf(text, m.index),
          short = tag.split(".").pop();
        if (
          /^(ImageView|ImageButton|AppCompatImageView|AppCompatImageButton|FloatingActionButton)$/.test(short) &&
          !/contentDescription|importantForAccessibility\s*=\s*"no/.test(a)
        )
          add(
            "native-no-label",
            LABEL('Add android:contentDescription="...", or android:importantForAccessibility="no" if decorative.'),
            file,
            line,
          );
        if (
          /^(EditText|TextInputEditText|AppCompatEditText)$/.test(short) &&
          !/android:hint|labelFor|contentDescription|autofillHints/.test(a)
        )
          add(
            "input-no-label",
            NOLABEL("Add a visible TextView with android:labelFor, or android:hint / a TextInputLayout hint."),
            file,
            line,
          );
        const size = attr(a, "android:textSize");
        if (size) {
          const n = parseFloat(size);
          if (!/sp$/.test(size))
            add(
              "text-not-sp",
              {
                severity: "worth-fixing",
                title: "Text sized in dp or px",
                why: "Only sp follows the user's font size setting; dp/px text stays tiny for people who enlarge text.",
                fix: "Use sp (preferably a text appearance style).",
              },
              file,
              line,
            );
          else if (n < 12) add("small-text", SMALL("sp"), file, line);
        }
        if (
          /^(Button|ImageButton|CheckBox|Switch|RadioButton|MaterialButton|AppCompatButton|ImageView)$/.test(short) &&
          (short !== "ImageView" || /clickable\s*=\s*"true"/.test(a))
        )
          for (const k of ["layout_width", "layout_height", "minWidth", "minHeight"]) {
            const v = attr(a, "android:" + k)?.match(/^(\d+(?:\.\d+)?)dp$/);
            if (v && Number(v[1]) < 48)
              add(
                "small-tap-target",
                {
                  severity: "worth-fixing",
                  title: "Tap targets smaller than 48dp",
                  why: "Small controls are hard to hit, especially one-handed or with motor impairments.",
                  fix: "Make the touch area at least 48x48dp (extra padding or a touch delegate is fine).",
                },
                file,
                line,
              );
          }
        const tc = attr(a, "android:textColor")?.match(/^#([0-9a-f]{6}|[0-9a-f]{8}|[0-9a-f]{3})$/i);
        if (tc) {
          const h6 = tc[1].length === 8 ? "#" + tc[1].slice(2) : hexFull("#" + tc[1]);
          if (!/android:background/.test(a) && contrastOnWhite(h6) < 3) add("low-contrast-text", LIGHT, file, line);
          colors.add(h6);
        }
        const bg = attr(a, "android:background")?.match(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i);
        if (bg) colors.add("#" + bg[1].slice(-6).toLowerCase());
      }
    } else if (isReactNative(text)) {
      if (/\b(Animated\.(timing|spring|loop|sequence)|LayoutAnimation|react-native-reanimated)\b/.test(text))
        rnMotion ??= file;
      if (/isReduceMotionEnabled|useReducedMotion|ReduceMotion/.test(text)) rnReduced = true;
      for (const t of tags(text, "Image|ImageBackground|FastImage"))
        if (
          !t.spread &&
          !/accessibilityLabel|alt=|aria-label|accessible=\{false\}|accessibilityElementsHidden|importantForAccessibility=["']no/.test(
            t.attrs,
          )
        )
          add(
            "native-no-label",
            LABEL("Add accessibilityLabel (or alt), or accessible={false} if decorative."),
            file,
            lineOf(text, t.index),
          );
      for (const t of tags(text, "TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|Pressable"))
        if (!t.spread && !/accessibilityRole|\brole=/.test(t.attrs))
          add(
            "rn-no-role",
            {
              severity: "worth-fixing",
              title: "Tappable elements without an accessibility role",
              why: "Screen readers announce them as plain text, not as buttons or links.",
              fix: 'Add accessibilityRole="button" (or "link") and an accessibilityLabel when there is no text.',
            },
            file,
            lineOf(text, t.index),
          );
      for (const t of tags(text, "TextInput"))
        if (
          !t.spread &&
          !/accessibilityLabel|aria-label|accessibilityLabelledBy|aria-labelledby|\blabel=/.test(t.attrs)
        )
          add(
            "input-no-label",
            NOLABEL("Add accessibilityLabel (a placeholder alone is not read as a label)."),
            file,
            lineOf(text, t.index),
          );
      for (const m of text.matchAll(/\bfontSize\s*:\s*(\d+(?:\.\d+)?)/g))
        if (Number(m[1]) < 12) add("small-text", SMALL(""), file, lineOf(text, m.index));
      for (const m of text.matchAll(/\bcolor\s*:\s*['"](#[0-9a-f]{3,8})['"]/gi)) {
        const block = text.slice(text.lastIndexOf("{", m.index) + 1, text.indexOf("}", m.index));
        const h = hexFull(m[1]);
        colors.add(h);
        if (!/backgroundColor/.test(block) && contrastOnWhite(h) < 3)
          add("low-contrast-text", LIGHT, file, lineOf(text, m.index));
      }
      for (const m of text.matchAll(/\bbackgroundColor\s*:\s*['"](#[0-9a-f]{3,8})['"]/gi)) colors.add(hexFull(m[1]));
    }
  }
  if (rnMotion && !rnReduced)
    add(
      "no-reduced-motion-react-native",
      {
        severity: "fix-first",
        title: "Animations ignore the system reduce-motion setting (React Native)",
        why: "People who get motion sickness turn this setting on; the app should respect it.",
        fix: "Check AccessibilityInfo.isReduceMotionEnabled() (or reanimated's useReducedMotion) and skip or shorten movement.",
      },
      rnMotion,
      null,
    );
  if (colors.size > 12)
    add("color-sprawl-mobile", {
      severity: "worth-fixing",
      title: `Many one-off colours (${colors.size} distinct) in layouts or styles`,
      why: "Colours written inline instead of in a theme drift apart and make restyling slow.",
      fix: "Move them into a theme (colors.xml / a shared theme object) and reference those.",
    });
}
