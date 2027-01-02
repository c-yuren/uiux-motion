# Routing and progressive loading

Use [activation](activation.md) for authority and [context selection](../profiles/context-selection.md) for evidence. Choose relevant product, platform, input, intent, stage, domains, depth and scope independently. Ask only when ambiguity would materially affect scope, permission or the deliverable. The optional `context.mjs plan` validates hand-supplied fields and lists files. The host interprets the request and decides what to read.

## Choose workflows and stages

- The quick Produce shortcut is for a specified, explicitly authorized, low-impact local fix of a confirmed existing target (`existing: "yes"`) with no pending review. Use [existing awareness](../workflows/existing/guide.md), then [Adjust](../workflows/existing/adjust.md) or [Repair](../workflows/existing/repair.md), [Produce](../workflows/produce/guide.md) and targeted [quality checks](quality.md). Open a specialist only when a decision calls for it. Keep profile, operations and contract reads for work that needs them.
- For Adjust or Repair with an unknown or omitted target status, stay in Design and check [context selection](../profiles/context-selection.md) even when Produce or Both was requested. Inspect relevant routes, components and project notes first. Ask only if material ambiguity remains. If evidence confirms the target, route again with `existing: "yes"`. An absent target (`existing: "no"`) blocks these existing-work intents.
- Use [Extend](../workflows/existing/extend.md) for a new page in an existing product and [Refine](../workflows/existing/refine.md) for ordinary improvements. Inherit visual choices and tokens. An explicit [Redesign](../workflows/existing/redesign.md) can change the composition and style in scope. Preserve required functions, data, constraints and accessibility.
- Use [Create](../workflows/creation/guide.md) for a new product or standalone artifact. Follow [Audit](../workflows/shared/audit.md) or [Validate](../workflows/shared/validate.md) for review. Use [audit gates](audit.md) and a baseline for broad audit or refinement. Find migration, system, learning, exploration and resume in the [shared workflows](../workflows/shared/).
- Use [Design](../workflows/design/guide.md) when a choice needs to be made and [Produce](../workflows/produce/guide.md) when implementation is authorized. Significant redesign, separate stages and handoff use a [contract](../workflows/design/contract.md). Consult [operations](operations.md) for project state and coordinated work.

## Choose specialist guides

Use the main action and evidence to select only the guides that change a decision.

| Decision | Guide |
| --- | --- |
| What should be seen first, which comparisons matter, or how to organize a chart or dashboard | [Information](../modules/information/guide.md) |
| Composition, type, color, materials or icon geometry | [Visual](../modules/visual/guide.md), with [CJK](../modules/visual/cjk.md) or [Slides](../modules/visual/slides.md) when relevant |
| Controls, forms, focus, feedback or error recovery | [Interaction](../modules/interaction/guide.md), with [navigation patterns](../modules/interaction/navigation-patterns.md) if choosing how to move among destinations |
| Continuity, timing, waiting or interruption | [Motion](../modules/motion/guide.md). Preserve essential feedback without movement or forced waits. |
| Visual character, perceived fit or which version to keep | [Aesthetics](../modules/aesthetics/guide.md), including when the user only describes how it feels |
| Distinct new directions | [Creativity](../modules/creativity/guide.md) |
| Adapting existing patterns and checking licenses | [Templates](../modules/templates/guide.md) |

Use [design criteria](../modules/aesthetics/criteria.md) to find checks and specific guides by problem. Pass the chosen domains to the optional CLI. Its domain recommendations remain defaults when the caller has supplied none. Prefer existing or native tools. Consult the optional [UI Moments provider](../integrations/providers/ui-moments/guide.md) only when needed, with permission before network access. No MCP or installs are required.

## Compatibility

Old visual, motion, information and interaction modes narrow the domains. Design and preview map to Design. Enhance maps to scoped Refine. Template maps to exploration or production according to the request. Audit, repair, refine, validate, explore, system, learn and resume retain their meanings. Keep one task owner and registry. Record any references or checks that are unavailable.
