# Existing Design Awareness

Before touching existing work, locate requested surface and source assets, inspect current render/behavior, existing tokens/styles, component boundaries, architecture, dependencies, relevant states, tests, git status and user locks. Record baseline proportional to scope; screenshots/recordings when possible. Distinguish intentional choices from defects; if unclear preserve them. Prefer existing dependencies and conventions. Do not replace identity, architecture or shared components merely for novelty.
Check downstream consumers, shared tokens, responsive variants, inputs, locales, async states and previous approvals. Determine smallest safe ownership scope. Keep unrelated edits intact; if concurrent conflict, stop that path and reconcile. If baseline cannot be observed, record limitation and avoid claiming improvement. Use .uiux registry for full/batch audit; do not force it for a trivial edit. Choose exact intent: [extend](extend.md), [adjust](adjust.md), [refine](refine.md), [redesign](redesign.md), [repair](repair.md), [migrate](../shared/migrate.md).

## Quick path (keep it simple for the user)

1. **Look.** Run `uiux.mjs status` and, when the request is an audit or vague ("feels off", "make it better"), `uiux.mjs check`. Read the project notes it lists. Open the real render when you can.
2. **Tell.** Summarise in plain language: what is wrong, why it matters to a person using the product, how big the fix is. Group as fix first / worth fixing / nice to have, numbered, so the user can answer "1-3". Mention what is protected.
3. **Change.** Only what was chosen, smallest scope, owner's uncommitted edits untouched (prefer a new file or an isolated hunk over editing lines someone else has open). If you cannot ask, apply low-impact fixes from the chosen list only and deliver anything high-impact as an isolated proposal.
4. **Prove.** Re-run `check` (the fixed items should disappear), check the render and the states you touched, and say which checks you did not run. Save state with `sync` and the registry when the work spans sessions.
   Final report, in this order: what changed (before and after in one line each), what I left alone and why, what I could not verify, what I need from you.
