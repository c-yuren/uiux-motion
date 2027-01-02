# Color roles: base, structure, accent

Use when a palette, a light/dark pair or the weight of an accent is in question. Brand colors, measured contrast and semantic colors (error, success, warning) come first; the split below only helps you notice when one role has taken over. Read [visual](guide.md) for the general color rules.

## Three roles

- **Base** covers most of the surface: page and large panels. Its job is calm and legibility, so it is the quietest color.
- **Structure** gives form: side rail, panel fills and decorative dividers. Secondary text and data marks have independent tokens. It separates regions without asking for attention.
- **Accent** marks where you want action or focus: the primary button, the selected item, the one series or value the view is about. It is rare on purpose. If everything is accented, nothing is.

A 60 / 30 / 10 split of visible area is a quick heuristic for the starting balance, nothing more. Brand palettes, a dense chart, a photo-led page or a status-heavy console can sit well outside it. Use it to ask "which role is taking too much room?", never as a pass/fail rule.

## Same layout, two themes (original example)

A timetable app has a header, a left rail, a weekly bar chart, a task list and one "Start" button. Light and dark use the same layout and the same role for every element; only the values change.

| Role | Light | Dark | Used for |
| --- | --- | --- | --- |
| Base | warm paper `#F6F3EC` | deep ink `#12161F` | page, large panels |
| Structure | graphite `#2B2F38` | slate `#2E3A4D` | rail fill and decorative dividers only |
| Rail text | `#FFFFFF` | `#FFFFFF` | labels on structure |
| Secondary text | `#596172` | `#B9C4D6` | captions and axis labels on base |
| Comparison mark | `#647189` | `#8496B0` | earlier bars on base |
| Accent | teal `#0B7A75` | mint `#5BE0C8` | Start fill and current bar on base |
| Button text | `#FFFFFF` | `#12161F` | Start label on accent |

Separate bars with base-colored gaps, label the current week directly and mark selection with a shape. Keep Start prominent through placement and size. The slate divider against ink measures only 1.58:1 and cannot carry a bar, control boundary or focus indicator.

Using WCAG relative luminance, divide the lighter value plus 0.05 by the darker plus 0.05. Light / dark ratios on the specified adjacent surfaces are 4.44 / 6.01 for comparison bars, 4.67 / 11.15 for current bars and button fills (minimum 3:1), 5.61 / 10.28 for captions, 13.41 / 11.48 for rail text and 5.18 / 11.15 for button labels (minimum 4.5:1). Recalculate before changing a background or placing marks together.

Accent may also step outside its share for meaning that must not be missed: an error banner in red does not break the rule, it follows the semantic-color rule. It must still read with text or an icon, not color alone.

## Counter-examples

- A brand that is a saturated color everywhere (a gradient-heavy consumer brand): keep the brand, and find the quiet role for dense reading areas such as tables and forms.
- A multi-series chart needs several hues. Each series gets a distinct, labelled color; this is data encoding, not accent creep.
- Accent used on five unrelated buttons. Reduce to one per decision region and demote the others.
- Dark mode made by inverting light values. Recheck every role.

## Acceptance

| Check | How to observe |
| --- | --- |
| Roles are named | A token map lists base, structure, accent per theme; components use tokens, not raw values |
| Focus lands | Thumbnail at small size: the primary action or subject is the strongest saturated mark |
| Accent is rare | Justify the emphasis per decision region against the task and brand |
| Contrast holds | Text on each real background, button label on accent, focus ring and chart marks measured in both themes |
| Layout equal | Overlay light and dark screenshots at one width: no element moved, only values changed |
| Not color alone | State and selection still read in grayscale (text, icon or shape) |

With no render, color predictions are hypotheses; say so.
