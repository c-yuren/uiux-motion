# Product context selection

Use the user's goal and constraints first, then evidence from the relevant project and current behavior. A single product may combine a presentation area and a task-oriented form. Select the primary role for the part people are using. Secondary roles provide constraints.

1. Identify the project and page purpose. Find what the person needs to learn or do first. Look at what they need before acting and how they recover if the action fails.
2. Identify the platform and input from the brief, project or observed use. Web and mobile can both apply. A desktop screen may need keyboard and assistive input. Keep unevidenced fields unknown.
3. Inspect nearby routes, components, tokens and design notes when there is no render. Follow the relevant patterns for ordinary work. State a specific assumption if needed and mark anything the evidence cannot show, such as actual layout, input behavior or brand. Name an observable check that could confirm the decision.

| Task and evidence | Design choice and reason | Check |
| --- | --- | --- |
| Public course signup on a phone, session choice determines availability | Put date and seats before personal fields to avoid wasted entry. Keep a single column and show inline conflicts | A full session preserves typed details and offers another date |
| Staff course signup on desktop, operators enroll many people | Keep session context beside a compact keyboard-driven roster to reduce repeated lookup. Return focus to the problem field and keep the entry when saving fails | Tab through two enrollments and retry a failed save without reselecting the session |
| Same public course site, course detail for undecided readers | Lead with outcomes and schedule, then offer signup once the reader can compare | At narrow width the schedule is readable before committing |
| Existing order detail, list rows expose delivery status and a retry control | Reuse the status vocabulary and place recovery by the failed shipment so a retry has an unambiguous target | Retrying one shipment leaves other rows intact |

## Product profiles

- [Tool](products/tool.md) — frequent task completion and precision
- [Presentation](products/presentation.md) — narrative and brand
- [Dashboard](products/dashboard.md) — data and state monitoring
- [Content](products/content.md) — reading and discovery
- [Commerce](products/commerce.md) — honest comparisons and checkout
- [Artifact](products/artifact.md) — independent graphics, documents or media

## Platform profiles

[Desktop](platforms/desktop.md), [Mobile](platforms/mobile.md), [Web](platforms/web.md), [Tablet](platforms/tablet.md), [Print](platforms/print.md).

Read [usage, input and media](contexts/usage.md) when those details affect behavior. Use [routing](../core/routing.md) for the workflows and specialist guides. A complex task may record context under `.uiux/tasks/<task-id>/context.json`. Keep evidence for a small task in the response.
