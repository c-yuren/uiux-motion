# Chinese, Japanese and Korean (CJK) text

Read when the interface, document or slides contain CJK text, or will be localized into it. Defaults below are for Traditional Chinese (zh-Hant); adjust for Simplified Chinese, Japanese and Korean conventions. Follow the project's existing conventions when they are deliberate.

## Language and fonts

- Declare the language: `lang="zh-Hant-TW"` (or `zh-Hant`, `zh-Hans`, `ja`, `ko`) on the root, and `lang` on passages in another language. Browsers choose glyph variants, fonts and line breaking from it; screen readers choose the voice.
- Put the Latin face first, then CJK faces per platform, then the generic family: for example `Inter, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif`. Without explicit CJK faces the page looks different on Windows, Mac and phones.
- Many CJK fonts ship few weights. Check that the weights you use exist, or the browser fakes bold. Avoid thin weights for small text.
- Web fonts for CJK are large (several MB). Prefer system fonts; if a brand face is required, subset it and use `font-display: swap`.

## Setting text

- No italic: CJK scripts have none and browsers slant glyphs artificially. Emphasize with weight, colour, a different face, or `text-emphasis` marks. Scope italic to Latin with `:lang(en)`.
- Letter-spacing 0 to 0.05em. Never tighten CJK; negative tracking makes strokes collide.
- Body line height about 1.6 to 1.8 (headings 1.3 to 1.4). CJK lines are visually denser than Latin.
- Line length about 25 to 40 characters on desktop body text (`max-width` around 30 to 40em), fewer on phones.
- Body size at least 16px on screens; 18px or larger for older readers or long reading.
- Line breaking: keep `word-break: normal` (never `break-all` for prose) and use `line-break: strict` so closing punctuation does not start a line. Add `overflow-wrap: anywhere` only where long URLs or IDs can overflow.
- Justified text suits CJK prose; mixed Latin and CJK lines may need `text-justify: inter-character` and a render check for gaps.
- Spacing between CJK and Latin or digits: follow the project. Do not insert spaces in content you did not write. `text-autospace` is not supported everywhere, so treat it as an enhancement.
- Punctuation: Traditional Chinese uses full-width marks (，。、：；！？) and corner quotes 「」『』. Do not mix half-width commas into Chinese sentences.
- Numbers in tables and changing values: `font-variant-numeric: tabular-nums`.

## Layout and interaction

- Test with real, long strings with no spaces: CJK text has no word breaks, so flex and grid items overflow unless they have `min-width: 0`.
- Translated labels change length: Chinese is often shorter than English, German much longer. Do not size buttons to one language.
- Input method editors (IME): people choose characters before committing. Do not submit, search or validate on Enter or `input` events while `event.isComposing` is true; wait for `compositionend`. Test with a real IME.
- Truncation: ellipsis after a fixed number of characters, not words; prefer `line-clamp` with a way to read the full text.
- Vertical writing (`writing-mode: vertical-rl`) is a deliberate editorial choice; check punctuation rotation and scroll direction in a real render.

## Native apps

- Locale decides glyphs: the same Han character differs between Traditional Chinese, Simplified Chinese and Japanese fonts. Set it on the app or text: SwiftUI `.environment(\.locale, Locale(identifier: "zh-Hant-TW"))`; Android `TextView.setTextLocales` or Compose `TextStyle(localeList = LocaleList("zh-Hant-TW"))`; Flutter `locale` on `MaterialApp` (and `Text.locale` for mixed passages).
- Fonts: system fonts (PingFang on Apple, Noto Sans CJK on Android) are usually the right choice. In Flutter set `fontFamilyFallback` (for example `["PingFang TC", "Noto Sans TC"]`) so Latin-first families fall back predictably.
- Line height: SwiftUI `.lineSpacing` adds space between lines (start around 0.4 to 0.6 of the font size for body); Compose `lineHeight = 1.6.em`; Flutter `TextStyle(height: 1.6)`. Check that descenders and the first line are not clipped.
- No italic: avoid `.italic()`, `FontStyle.Italic` and `fontStyle: FontStyle.italic` on CJK text.
- Dynamic Type and font scale: CJK labels grow taller rather than wider; test at the largest accessibility size for clipping and overlap.
- IME: respect composing text before acting on input (UIKit `markedTextRange`, Android composing spans, Flutter `TextEditingValue.composing`). SwiftUI `onSubmit` fires on commit, but live search on `onChange` must tolerate partial input.

The static `check` flags italic, negative tracking, tight body leading, missing CJK fonts and a wrong `lang` on CJK pages. Everything else here needs a real render or input test.
