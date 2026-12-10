# Design spec sheet

A reviewable, single-file specification a person can open by double-click and an implementation agent can read as data. Use it only when the user asks for a spec sheet, a design handoff, or "spec first, build later", or when the task is Design Only and a reviewable artifact is wanted. Do not force it on ordinary adjustments or repairs; a short design note or contract is enough there (see [contract](contract.md)).

## Fixed rules

- **One source of truth.** (A built example you can open: `assets/examples/design-spec.example.html`.) Write `design-spec.json`, then generate the sheet; never hand-write the HTML. Run `node <this skill>/scripts/spec.mjs init spec.json`, edit it, then `build spec.json design-spec.html`. `check design-spec.html` re-verifies the file (JSON valid, numbers on the page match the JSON, no external resources, approval marker matches).
- **Single `.html`, no external resources.** No CDN fonts, scripts, images or stylesheets. Fonts are system stacks (the example uses a geometric-leaning sans stack with CJK fallbacks and a monospace stack for values).
- **Embedded contract.** The JSON sits in `<script type="application/json" id="design-tokens">`. Implementers read that block, not the markup. It links to the task's design contract through `meta.contract` instead of duplicating it.
- **Every component lists all seven states**: default, hover, active, focus, disabled, loading, error. A state that does not apply is `{"na": "reason"}`; it is never omitted. Every component also gets a live instance that really responds (hover, press, focus, loading, validation, modal, toast, dropdown).
- **Optional extras.** A component may add a `selected` state (current page, toggled item). The top level may carry `openQuestions`, `locked` and `unsupportedByThisSheet` (lists of strings, or objects with an `id` and optional `note`, `rule`, `spec`, `source` or `asBuilt` text); they appear on the sheet as review notes. Put every decision you need from the user in `openQuestions`, numbered, and repeat them in your reply.
- **Shape and radius section.** Derived from the tokens and the first button component: each radius token (plus a pill) against that button's height and side padding, with a counter-example of padding that crowds the curve; an icon-only control at its proportion; concentric versus equal nested radii. `check` recomputes it, so it cannot disagree with the JSON.
- **Measured, not typed.** Inspect Specs reads padding, size, radius, font and contrast from the browser at hover time; the contrast table is computed from the tokens. Only colour values that are opaque hex are accepted so ratios are exact.
- **Light and dark.** Give `light` and `dark` values for every colour, or none: a single-theme sheet is allowed but says so.
- **Hard gate.** `approval.status` starts as `pending`. After `build`, stop: report the file, what to look at, and the open questions. Implementation, project scaffolding and business logic start only after the user approves in their own words. Record it with `spec.mjs approve spec.json --by NAME --quote "their words" --html design-spec.html`. Never approve on your own, never infer approval from silence, praise of a mockup, or a prior stage.

## Defaults you may change

- The look of the sheet itself (paper or charcoal ground, hairlines, 12-column grid, monospace for values) is a neutral display canvas so that the product's own colours and components are the focus. It is **not** a style for the product. A project's own brand, tokens and conventions always win; the sheet only displays them.
- Which sections to include grows with the task: a small request needs colours, type, and the components it touches; a redesign adds the grid overlay, breakpoints and the full matrix.
- Component types supported: button, input, card, toast, modal, dropdown. For anything else, describe it in the contract and show it in an isolated prototype.

## Before you build

1. Read the project's real tokens and components (see [existing awareness](../existing/guide.md)); seed `spec.json` from them. Never ship the neutral example values as if they were the project's design.
2. Check the sheet in a browser when one is available: states render, live instances respond, light and dark both read well, nothing overflows at the narrow breakpoint. Say which of these you did not check.
3. Read [geometry](../../modules/visual/geometry.md) for radius against padding, icons and nesting; `validate` warns when a component's side padding crowds its radius, and, for components that list `contains: [ids]`, when a child's radius is not concentric with its parent's (outer radius minus padding and border).
4. Keep the JSON honest: n/a reasons must be true, contrast failures stay visible (the validator warns, it does not hide them).

Approval is bound to the canonical design JSON hash. Any changed design or old approval without a hash requires a new user decision. Reset approval to pending, regenerate the sheet and request approval again. HTML check also compares against complete deterministic regeneration (ignoring line-ending differences); rebuild rather than manually editing generated markup.

## Tokens in and out

- `spec.mjs import tokens.json design-spec.json [--dark tokens.dark.json]` reads W3C Design Tokens (DTCG) such as Figma variable or Tokens Studio exports: aliases, rem and object units, colour objects, typography composites, and dark values in `$extensions.mode.dark` or a second file. Example components that need tokens the file lacks are left out and listed; add components with the project's own token names before `build`. Approval always starts pending.
- `spec.mjs export design-spec.json css|tailwind|tailwind3|dtcg [OUT]` writes CSS custom properties (light, dark by preference and `[data-theme]`), a Tailwind v4 `@theme`, a Tailwind v3 `theme.extend` that points at those CSS variables, or DTCG JSON. It warns when the spec is not approved yet; it never overwrites an existing file.
