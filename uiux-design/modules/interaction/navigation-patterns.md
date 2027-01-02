# Side navigation patterns

Use when choosing or reviewing how a navigation rail or drawer opens, or when deciding whether side navigation is right at all. Existing navigation is inherited and a locked one stays as is; this helps new work and reviews. Inherit the product's labels and icons. Read [interaction](guide.md) for focus and input rules.

## Decide in this order

1. **How many destinations, how deep?** Up to about five to seven flat destinations can live in a top bar. More, or two levels, want a side structure.
2. **How often is it used?** Constant switching between sections (a work console) wants navigation always visible. Occasional wayfinding (a reading app) can hide it.
3. **How wide is the screen?** Wide: show a rail or panel beside content. Narrow: navigation must not squeeze content; it covers it or moves aside.
4. **What input?** Touch has no hover, so anything that opens on hover needs a tap or focus trigger too. Keyboard users must reach, open, leave and return.

## Modes

| Mode | What it does | Fits | Watch for |
| --- | --- | --- | --- |
| Overlay | Menu slides over the page with a scrim | Narrow screens, occasional use | Acts as a modal: focus inside, Escape closes, scrim tap closes, page behind inert |
| Push | Page slides aside to make room | Tablets and mid widths where content can shrink | Content reflows or clips while moving; heavy on low power; do not use when the page cannot narrow |
| Reveal | Page steps back like a card, menu sits underneath | Brand moments in low-frequency apps | Costly depth effect, hides content state; avoid for frequent switching |
| Icon rail | Narrow persistent rail of icons | Wide screens, experienced users, few stable destinations | Icons need accessible names and a visible label on focus or hover; unfamiliar icons slow people down |
| Expanding | Rail grows to show labels on demand | Wide screens where space matters but labels help | Hover-only expansion fails on touch: add a button; expansion should overlay or push predictably without jumping the page |
| Accordion | Groups open in place | One list with nested children, moderate depth | Only one open group at a time when long; state kept on reload; use a real expanded state |
| Two-level | Section rail plus a panel of pages | Large products with many pages per section | Needs width; on narrow screens collapse to a drawer with a back step |
| Floating | Light detached panel | Few destinations, secondary navigation, canvas tools | Covers content, so it must close after choosing and not trap the user; weak for deep structure |
| Top bar | Destinations across the top | Few flat destinations, wide content (tables, wide charts) | Does not scale past a handful; collapse to a menu on narrow widths |

Switching between modes at breakpoints is normal: for example an icon rail or expanding rail on wide screens that becomes an overlay below a tablet width. Do not change the destination set between modes.

## Behavior every mode needs

- **Selected state.** The current page is marked by more than color (weight, marker or text) and exposed as current to assistive technology. It survives reload and deep links.
- **Keyboard.** A button opens and closes it with an accessible name and expanded state; arrows or Tab move within; Escape closes a drawer or floating panel.
- **Focus after closing.** Return focus to the trigger; after choosing a destination in an overlay, move focus to the new page's heading or main region.
- **No hover-only access.** If hover shows labels or sub-items, a tap or focus shows them too.
- **Fast switching.** Opening and closing can reverse mid-move without jumping or stacking; choosing a destination twice quickly loads it once. A stale page response does not replace the latest choice.
- **Reduced motion.** Show and hide without sliding; state and focus unchanged.
- **Long labels and locales.** Wrap, truncate with full text on focus, or widen deliberately. Test the longest translation and a badge count such as "99+".

## Acceptance

| Case | Expected, observable |
| --- | --- |
| Narrow phone, nine destinations | Use a scrollable overlay with all nine labelled links. If frequent switching warrants bottom navigation, show three frequent links and More opening the other six in a drawer. Never put nine in one row. Verify all nine by touch and keyboard, Escape or scrim dismissal returns focus to the opener, selection focuses the new heading |
| Wide console, frequent switching | Persistent rail or two-level panel; never hidden behind a tap; selected item visible |
| Four flat destinations, wide tables | Top bar is considered and justified against a rail; the wider content area is the argument |
| Touch device | Every item and child reachable without hover |
| Tab through | Order matches visual order; closed drawer items are not focusable |
| Open, close, open quickly | No jump, no duplicate panel, final state matches the last input |
| Reduced motion on | Instant toggle, same state |

Counter-example: picking "Reveal" for a daily-use admin because it looks impressive. It hides context on every switch; use a rail or panel.
