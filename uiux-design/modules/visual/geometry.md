# Corner radius and shape geometry

Radius is a relationship, not a style token alone. Decide it together with size, padding, content and nesting. Inherit the project's existing shape language first; these rules say how to keep it coherent, not which shape to choose.

## Radius and content (text, icons)

- **Padding must clear the curve.** Inline padding should be at least about three quarters of the effective radius (the radius, capped at half the height). A pill button of height 40 has an effective radius of 20, so its side padding should be roughly 16px or more; 8px makes the label crowd the curve and look off-centre. Fixed small radii (2 to 6px) rarely need attention.
- **Radius against height.** Keep radius at or below half the height; beyond that the shape is a pill or circle whatever the value says. Choose deliberately between rectangle-ish (about 4 to 8px), soft (about a quarter of height) and pill (half of height), and keep controls of the same height in the same family.
- **Icon-only controls.** Circle or rounded square. The icon is roughly 50 to 60 percent of the container (for 40px, a 20 to 24px icon), centred optically, not just by box. Round shapes carry less visual weight than their box, so pad slightly more than a square would.
- **Icon with label.** Space between icon and label is constant (commonly 8px at body size). The side with the icon takes a little less padding than the text side, because the icon's own visual edge is softer. Keep both clear of the curve.
- **Icon corner language.** Icon corner radius, stroke end caps and joins follow the component: sharp icons in rounded shells look foreign, and heavy strokes against thin borders look uneven. Match stroke weight to text weight.
- **Optical alignment.** Round letters (o, c, e) and circles overshoot; text in a pill looks shifted when measured by the box. Trust the render at 1x and 2x, not the numbers alone.

## Nesting

- **Concentric radii.** For a rounded container with padding p around a rounded child: child radius = container radius − p (minimum 0); if the child is not meant to be inset, container radius = child radius + gap. Equal radii on nested shapes make the corners look pinched. This only matters while the gap is smaller than the outer radius; once padding is at least the outer radius the inner shape is far from the curve and may use any radius.
- **Images and media in rounded cards.** Clip the media to the container, or give an inset image the concentric radius.
- **Borders and rings.** A focus ring or outline offset by d around a shape of radius r should have radius r + d. A 1px border is inside the radius; do not double-count it.
- **Do not nest every region in rounded cards.** Use spacing and lines to group before adding another rounded surface.

## Platform notes

- iOS and SwiftUI favour continuous (smooth) corners; Android and Material use fixed-radius shape families with sizes by component class. On the web, `border-radius` is circular arcs, so very large radii on non-pill shapes look blunt; consider `corner-shape` or an SVG mask only where the project already uses them.
- Do not change a platform control's native shape to enforce these rules; apply them to custom components.

## Checking

Run `uiux.mjs check` (flags padding that crowds a radius) and review the render at actual size, with long and short labels and with and without an icon. In a design spec sheet, validation warns on the same condition and Inspect Specs shows the measured radius and padding.
