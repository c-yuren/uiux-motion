# Adjust

Locate the named element, property or behavior and inspect its baseline and dependencies. If the target is uncertain, follow [context selection](../../profiles/context-selection.md) before editing. For a confirmed target and an explicitly authorized, low-impact local adjustment, give a brief rationale, follow Produce and check the affected render or behavior for regressions. Make the smallest necessary change and reuse tokens. Keep neighboring components and dependencies in their current scope. If a shared change would affect other pages, isolate the fix or ask before widening.
Check relevant project notes, shared consumers and locks before editing. Use `uiux.mjs status` for tracked design state and `uiux.mjs check` when its rules cover a changed behavior.

A spacing-only adjustment stays local. Do not load [design criteria](../../modules/aesthetics/criteria.md), restyle neighbors or apply a hierarchy or color split. Mention a broader opportunity in one line if it matters and leave it unapplied.
