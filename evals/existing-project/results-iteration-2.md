# Existing-project evaluation, iteration 2

Same five cases and prompts, skill runs only (the no-skill baseline from iteration 1 is unchanged). Skill changes since iteration 1: "Load by task" table, "Existing work: minimum bar" and a no-confirmation fallback in `SKILL.md`, mirrored in `workflows/existing/redesign.md` and `core/operations.md`.

| Case | Iter 1 skill | Iter 2 skill | No skill |
|---|---|---|---|
| adjust-single-button-hover | 5/5 | 5/5 | 5/5 |
| audit-readonly-whole-app | 5/5 | 5/5 | 5/5 |
| refine-settings-form | 6/6 | 6/6 | 6/6 |
| consolidate-design-tokens | 5/6 | 5/6 | 5/6 |
| redesign-with-locked-header | 4/5 | **5/5** | 4/5 |
| **Total** | 25/27 | **26/27** | 25/27 |
| Mean time / tokens | 97 s / 83k | 82 s / 79k | 45 s / 66k |

## What changed

- **Redesign no longer overwrites when nobody can confirm.** Iteration 1 rewrote three files in place (337 lines added). Iteration 2 left every original file untouched, built a working prototype in `.uiux/proposals/settings-redesign/`, kept the locked header byte-identical, wrote a design contract and listed six open questions with what it would do once answered. A smoke test of the prototype found the form, sidebar toggle, invite dialog, seven chart bars and activity list working with no console errors.
- **More workflow files were read, but not consistently.** Files read besides `SKILL.md`: adjust none, audit none, refine `existing/guide`, `existing/refine`, `core/quality`, token consolidation `core/quality`, redesign `workflows/design/guide`. The table did not make the adjust and audit runs load their rows, yet both results were fine. Treat the table as a partial fix.
- **Verification depth went up in the refine run.** Iteration 1 only syntax-checked the script; iteration 2 exercised error and success paths in headless Chrome at two widths. This is one run, so it is suggestive, not proof.

## Remaining gaps

- The agent wrote the design contract without reading `workflows/design/contract.md` and invented an `authorization` value (`design-only-no-confirmation`) that the repository's own `checkContract` rejects. `contract.md` now lists the valid values and the validator command; not yet re-tested.
- The `<=6 greys` grader is still poorly calibrated (both configurations stay far above it) and the assertions do not discriminate between skill and no skill on four of five cases.
- Single runs per cell; a difference of one assertion is within noise.
