# Surfaces, geometry and control detail

Use for dark or layered surfaces, nested corners, shadows, custom sliders, switches, wheel pickers, overlays and other finishing detail. Inherit the project's shape language and tokens first; these notes say how to keep the parts coherent. Radius and padding math is in [geometry](geometry.md). Each technique below can be replaced by a plainer one, listed in the fallback table, without losing function.

## Layers and depth

- **Dark surfaces are steps, not black.** Pure black flattens every layer into one. Use a very dark tinted base and raise each layer slightly lighter as it rises (page, panel, menu, tooltip), with a thin low-contrast border to hold the edge. Check that adjacent layers differ enough to read and that text keeps its contrast on each. On OLED a true-black page is a deliberate choice; then separate layers by border.
- **Shadow is composed.** One soft shadow usually reads as a smudge. Two to four stacked shadows (a tight contact shadow plus larger, fainter ones) read as a material lifted off the page. Keep the light direction the same across components. In dark mode shadows barely show; rely on surface lightness and border. Budget: several large blurs on many elements cost paint time, so use a single shadow on long lists and low-power devices.
- **Nested corners are concentric.** Inner radius = outer radius − the gap between them ([geometry](geometry.md)). Example: a panel with 16px radius and 4px padding wraps a child with 12px radius. Same radius on both pinches the corner; padding larger than the outer radius frees the child to pick any radius.
- **Corners meet the straight edge smoothly.** A plain circular arc can show a visible change where it meets the edge on large radii. A continuous-corner technique (where the project already supports it) removes the seam; otherwise keep radii modest. Do not override a platform control's native shape.

## Controls

- **Slider fill follows the thumb and the value.** One value is the source of truth: the thumb position, the filled track and the number shown all derive from it, with no second copy that can lag. Dragging, keyboard arrows, clicking the track and programmatic changes all go through the same update. The readout is a real text value. The fill can be drawn by CSS tied to the input's value or by a custom property set in the input handler.
- **Switch: off still reads as a control.** The off track needs a visible edge or tint against the page in both themes (contrast for the control's boundary, not only for the thumb), and the on state must differ by more than color (position, plus text or an icon where meaning is not obvious).
- **Wheel picker rows.** Each row's tilt or scale comes from its distance to the center, driven by scroll position, so the selected row reads flat and neighbors recede. The selected value must also be announced and reachable by keyboard.
- **Hold-to-confirm fill.** Fill slowly while held so the user can change their mind, and release quickly on cancel. The label says what will happen; completion is confirmed in text. See [feedback patterns](../interaction/feedback-patterns.md#hold-to-confirm).
- **Neighbor-aware rows (dock-like).** Magnifying or shifting neighbors of a hovered item suits a pointer with space to spare. It does nothing on touch and must not hide labels or shift the hit target under the pointer.
- **Flip card.** Hide the face pointed away (`backface-visibility: hidden` on both faces) and remove the hidden face from tab order and the accessibility tree, or hidden controls stay focusable. Keep a labelled toggle outside both faces and return focus to it before hiding a focused face. Under reduced motion or without 3D support swap the same content and actions instantly, announce the visible side and keep only that side reachable.

## Overlays

An overlay (menu, popover, tooltip) is placed from its trigger and the space around it. Prefer the side with room, flip when the preferred side would clip, shift along the edge to stay inside the viewport, and cap width and height with internal scroll. Compare needed height with the room on each side; the larger room wins only after the flip rules have run. Animate from the trigger side after placement so the motion matches the final origin. Escape closes, focus returns to the trigger.

On narrow screens, wrap long labels first and let rows grow. If truncation is unavoidable, provide a visible “Show full label” button that reveals the full text in place by keyboard (Enter or Space) and touch (tap) without activating the item. Never rely on `title` or hover alone.

## Fallbacks

| Technique | Use when | Fallback that stays readable and operable |
| --- | --- | --- |
| Scroll-driven row tilt or fill (`animation-timeline`) | Browser target supports it; wrap in `@supports` | Static list with the selected row highlighted, or set tilt from a small scroll handler; no tilt is fine |
| Anchor-based flip (`position-try-fallbacks`) | Supported and the anchor exists | Measure trigger and viewport in script on open and choose side; or a fixed bottom sheet on narrow screens |
| Continuous corners (`corner-shape`) | Already in use and supported | Ordinary `border-radius` with a smaller radius |
| Stacked shadows | Few, large surfaces | One shadow or a border only; always on lists and low-power devices |
| `:has()` neighbor effects | Pointer with hover, wide room | No effect on touch, coarse pointers or narrow widths |
| Continuous backdrop blur or glass | Background is simple | Solid surface at sufficient contrast; never let blur carry legibility |

On a narrow window: reflow regions by priority, give menus a full-width sheet, keep tap targets at least 24px (aim for more), and test the longest localized label. Use `@media (prefers-reduced-motion: reduce)` to drop tilt, squash and fill animations while keeping state changes instant and visible.

## Counter-examples

- A brand or OLED product that deliberately uses a true-black page: keep it and separate layers with borders instead of lighter fills.
- Tilted wheel rows on a long form where people scan many options quickly: the tilt slows reading, so use a plain list.
- Squash, glow or glass on every control of a dense tool: depth that appears everywhere stops meaning anything; spend it on the layer that needs lifting.
- An overlay placed only by a CSS flip rule on a browser that lacks it: it clips silently, so keep the scripted fallback.

## Acceptance

| Check | How to observe |
| --- | --- |
| Layers separate | Screenshot in dark mode: each layer boundary visible without relying on shadow; text contrast measured per layer |
| Corners concentric | Measure outer radius, gap and inner radius; inner equals outer minus gap when the gap is smaller than the radius |
| Slider in sync | Drag, arrow keys and click: thumb, fill and readout agree at 0, 100, min and max, and after a programmatic change |
| Overlay survives edges | Open at all four edges at a narrow width with the longest label. Read the full text by keyboard and touch without hover. Check scrolling, selection and focus return on Escape |
| Flip with reduced motion | Toggle both ways by keyboard. Same information and actions, stable focus on toggle, no rotation or hidden tab stops |
| Fallback works | Disable the advanced feature or run without support: layout intact, control still usable |
| Low power | Performance profile on a target device with all shadows and blur; otherwise report it as unverified |
