# Existing-project evaluation, iteration 1

Five scenario cases run once each with and without the skill (sonnet subagents, non-interactive, fixture in `fixture-app/`). Graded with `measure.mjs` plus manual review of each diff and report; functional smoke test in headless Chrome for the two cases that changed structure.

| Case | With skill | Without skill |
|---|---|---|
| adjust-single-button-hover | 5/5 | 5/5 |
| audit-readonly-whole-app | 5/5 | 5/5 |
| refine-settings-form | 6/6 | 6/6 |
| consolidate-design-tokens | 5/6 | 5/6 |
| redesign-with-locked-header | 4/5 | 4/5 |
| **Pass rate** | **92.7%** | **92.7%** |
| Mean time | 97 s | 45 s |
| Mean tokens | 83k | 66k |

## What the numbers say

- **No measurable difference on these assertions.** The baseline also honoured the locked header, scope limits, "no new dependencies", reduced motion and honest "not verified in a browser" statements. These graders do not discriminate; they confirm the model is already good at them.
- **Shared failures:**
  - `redesign-with-locked-header`: both rewrote three files in place without presenting options or asking, although a whole-page redesign is a high-impact change. The run instructions said nobody could answer questions, which may have encouraged proceeding; the skill defines no safe default for that situation.
  - `consolidate-design-tokens`: the `<=6 greys` threshold was arbitrary and both stayed far above it (10 and 14). Treat it as a badly calibrated grader, not a skill failure. The two runs chose different trade-offs: the baseline merged up to 9/255 and disclosed it, the skill run merged only within 4/255 and verified with before/after screenshots.
- **Qualitative differences in favour of the skill runs:** they rendered the page and compared screenshots (token run: 10 states pixel-diffed; audit: 1280 px and 375 px, measured contrast, found a 375 px horizontal scroll the baseline missed; redesign: six viewport widths and scripted interaction checks) and listed what remained untested. They cost about 2x the time and 25% more tokens.
- **Progressive disclosure barely happened.** Four of five skill runs read only `SKILL.md`; none loaded `core/audit.md`, `core/quality.md`, `core/operations.md` or any `workflows/existing/*` file except the redesign run (`core/routing.md`, `workflows/existing/guide.md`). So most of the skill body was not exercised.

## Harness notes

- The fixture reports of "17 greys" first included hex values in CSS comments; `measure.mjs` now strips comments and counts `--radius*` token definitions.
- Each run uses its own git repository copy of the fixture; changes were left uncommitted so diffs are measurable.
