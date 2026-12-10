# Slides and decks

Read when creating, restyling or reviewing a slide deck (pitch, investor, report, talk, training). When another skill or tool produces the file format (for example a PowerPoint or slides skill), it owns the file mechanics; this guide owns the design decisions. Use both: decide the system here, then build it with that tool, and verify the rendered slides.

## Before styling

- Write the storyline first: one sentence per slide, read in order, should make the argument. Restyling cannot fix a deck whose order or claims are unclear; say so and propose the outline change separately.
- Ask who reads it and how: presented live (few words, big visuals), sent as a read-ahead (complete sentences, more detail), or both (presenter notes carry the spoken part).
- Keep existing brand, template and master slides unless the user asks to replace them. A restyle changes the system, not the content or the numbers.

## System

- Grid: one set of margins and columns on every slide; title and body always start at the same positions. Use the master or layout slides rather than per-slide nudges.
- Type: two or three sizes (title, body, caption), one or two families. Body text at least 18pt for presented decks, at least 12pt for read-ahead decks. For CJK text see [CJK text](cjk.md).
- Colour: neutral base, one accent for the point of each slide, semantic colours only where meaning needs them (gain/loss). Check contrast on the projector-safe assumption of washed-out blacks.
- Titles state the takeaway ("Revenue doubled after the price change"), not the topic ("Revenue").
- One idea per slide. Split rather than shrink; never go below the minimum size to make something fit.

## Data slides

- Pick the chart for the comparison (change over time, part of whole, ranking, distribution) and highlight the one series or bar the title talks about; mute the rest.
- Label directly instead of legends where possible; round numbers to what the audience needs; state units and source on the slide.
- Bar axes start at zero. Never alter data, scales or labels to make a point look stronger.

## Restyling an existing deck

- Inventory first: count layouts, fonts, sizes and colours in use, and list slides that break the grid. Report this before changing anything large.
- Fix the system (masters, theme fonts and colours), then the outliers. Keep every number, claim and chart value identical, and diff the text before and after.
- Deliver a few before/after slides for approval when the change is high impact (brand, structure); low-impact consistency fixes can go straight through.

## Verify

Render every slide (export to PDF or images) and look at them at the real size: overflowing text, overlapping shapes, fonts replaced by fallbacks, images stretched, contrast, and reading order for screen readers (slide titles present, alt text on meaningful images).
