# Audit only

Read [audit gates](../../core/audit.md) and [quality](../../core/quality.md) for the relevant scope. For a broad audit, `node <this skill>/scripts/uiux.mjs check` gives a prioritised static list. Inspect actual renders, states and interactions when available. Record findings and coverage limits. Write a registry or evidence files only when authorized. Keep feedback-only and no-write requests in the response.

For a broad audit, group findings by priority. Give the location, user impact, suggested change and size. A focused comparison can give the observed difference, trade-off and a check for anything you could not observe.

Use [design criteria](../../modules/aesthetics/criteria.md) (focus, feedback, cut, check) as questions only. Findings stay read-only and cite what you saw; do not turn a heuristic such as a color split into a failure.
