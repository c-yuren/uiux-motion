# Description trigger evaluations

Queries used to measure whether the `description` in `uiux-design/SKILL.md` makes an agent consult the skill.

- `description-triggers.json` — 20 queries (10 should trigger, 10 near-misses that should not). Used for optimization.
- `description-triggers-validation.json` — 8 queries the optimizer never saw. Use it to check for overfitting. (Seen during tuning since 1.4.0.)
- `description-triggers-fresh.json` — 16 queries (8 should trigger, 8 should not) written after the 1.4.0 tuning and later used to evaluate a wording change. Use a new holdout for future tuning.

Re-run with the `skill-creator` description optimizer (`scripts.run_loop` / `scripts.run_eval`, needs the `claude` CLI). Two things distorted our first runs, so check them before trusting a score:

1. **Duplicate installed copy.** If an identical copy of this skill is already installed in the host, it competes with the temporary command the harness injects, and trigger rates collapse. Make sure only one copy is visible during the run.
2. **Shared command directory.** The harness writes one temporary command per worker. If parallel workers share a project directory, each run sees the others' identical commands and only one in N can count as a trigger. Give every run its own project directory.

When a score looks implausibly extreme (for example 0% recall), reproduce one query by hand with `claude -p` before changing the description. Avoid copying wording from the queries into the description; check any change against the validation file.

## Ordinary requests in Traditional Chinese

### Blind host review

1. From the repository root run `node evals/ordinary-prompts.mjs` outside the evaluated session. It emits fourteen pairs of `query` and `evidence` in fixture order. Keep row numbers, the evaluation files, classifications, answer key and rubric outside the model's context. Expose the verified skill copy through normal discovery and give each fresh session one row's evidence as mock project context. Send its unmodified query as the entire user message. Use isolated mocks.
2. Before opening the [answer key](../uiux-design/tests/fixtures/ordinary-requests.json), record the row number, host, visible description and version, actual invocation trace and selected path, response, files read and any mock diff. A different installed description or path cannot establish project behavior. No suitable host run has been verified for this project description.
3. Score **discovery** separately. Compare observed selection or non-selection with `should_trigger` for one pass or fail per row. Record missing traces, mismatched installations and unrun cases as unknown. Report passes, failures and unknowns separately. Never infer selection from the answer.
4. Score **response** from the recorded work. Award one point each for identifying the goal from a specific fact, applying a concrete choice with a reason, and specifying an observable check with an expected outcome. Require 3/3 and preserved scope. Accept alternatives to `decision` supported by evidence. Invented platform or brand, writes during review, expanding a spacing fix or dropping required behavior fail the case. For backend and opt-out rows use a single pass/fail gate instead. Require the requested scope with no unsolicited design intervention. Mark missing evidence of execution unknown.
5. Compare each matched signup pair and the public site's signup and detail answers. For the event site check that information needed to choose a session and the primary action are clear on a phone, including recovery when a session fills. For staff check keyboard throughput, duplicate or failed entries and recovery without retyping. Each answer needs a choice grounded in that case. For other rows verify that ordinary changes keep existing visual patterns, explicit redesign retains required functions, data, constraints and accessibility, and missing renders are handled using nearby project evidence and explicit unknowns. Record the choice, reason and check from the actual response.

### Static checks with known classifications

Run `node --test uiux-design/tests/ordinary-requests.test.mjs uiux-design/tests/design-examples.test.mjs`. Fixture checks detect changed task cues, unrelated evidence and swapped decisions. Routing tests supply hand-labelled fields and verify contextual paths, a local spacing budget and a read-only audit under conflicting write instructions. [Example checks](../uiux-design/tests/design-examples.test.mjs) compute contrast and inject contradictory paragraphs in memory.

Use `node evals/ordinary-routes.mjs` for structured results, deduplicated paths and UTF-8 byte counts. An optional directory argument points to a local pre-change `uiux-design/` copy while keeping the fixture from this checkout. Keep this output out of blind sessions. The [R5 comparison](r5-comparison.zh-TW.md) records the measured baseline, route paths, byte-count method and remaining host checks.

## Historical results

All scores below apply to older descriptions only. The exact revision of the information-hierarchy experiment is unknown. None measures the description in this checkout.

| Date / description                                    | Main set (20) | Validation (8) |
| ----------------------------------------------------- | ------------- | -------------- |
| Generalized description (1.3.x), 3 runs per query     | 20/20         | 8/8            |
| 1.4.0 description (adds spec sheet / handoff), 3 runs | 20/20         | 6/8            |
| Re-run, 1.3.x description, 5 runs                     | not run       | 7/8            |
| Re-run, 1.4.0 description, 5 runs                     | not run       | 8/8            |

Fresh set (16 queries, 5 runs each), the first measurement after tuning:

| Description | Should-trigger (8) | Triggers over 40 runs | Should-not (8) | Triggers over 40 runs |
| ----------- | ------------------ | --------------------- | -------------- | --------------------- |
| 1.4.0       | 7/8 queries pass   | 34/40                 | 8/8 pass       | 0/40                  |
| 1.3.x (old) | 7/8 queries pass   | 33/40                 | 8/8 pass       | 0/40                  |

The one miss is the same for both descriptions: a request to turn a quarterly KPI table into something scannable in 10 seconds (which numbers to emphasise, what to group, phone layout) triggered 1/5. It is information design on a table with no mention of components, accessibility or motion, so the description's wording about dense data displays does not catch it. Other borderline cells: Android settings review (zh-TW) 3/5 with 1.4.0, SwiftUI Reduce Motion 3/5 with 1.3.x. The 1.4.0 description did not regress anything the old one handled, and neither description produced a false trigger. Left unchanged on purpose: one miss in eight is within run-to-run noise for a single query, and rewording for it would overfit this set.

An older description with the information-hierarchy sentence (exact version unknown, 5 runs per query, one copy visible) scored 20/20 on the main set (48/50 positive runs), 8/8 on validation (20/20) and 16/16 on the fresh set (39/40 positive runs). The KPI table query went from 1/5 to 5/5. No should-not query triggered in any run (0/110). The fresh set was used to judge this change and is no longer unseen.

A first pass of this run was discarded: a synced copy of the skill was installed in the host's skills directory and trigger rates collapsed (validation 0/20, several main queries 0/5), exactly the duplicate-copy distortion described above. It recovered once that copy was moved aside. Also, do not start a second evaluation loop while one is running: the two loops overlap and overwrite each other's output files.

Second fresh set, `description-triggers-fresh-2.json` (16 queries written after the change above and not used to tune anything; 5 runs each, one copy of the skill visible):

| Description                          | Should-trigger (8) | Triggers over 40 runs | Should-not (8) | Triggers over 40 runs |
| ------------------------------------ | ------------------ | --------------------- | -------------- | --------------------- |
| Older (with information hierarchy)   | 7/8 queries pass   | 35                    | 8/8 pass       | 0                     |
| Previous (without that sentence)     | 6/8 queries pass   | 32                    | 8/8 pass       | 0                     |

The hierarchy sentence helped: the customer report email query went from 2/5 to 5/5. The shared miss is a request to restyle a 10-slide investor deck (0/5 under both descriptions). Slide decks are covered by the description only as "visual presentation in documents or slides", and in a host that also offers a presentation-file skill the agent may route such requests there instead, so this miss may reflect skill competition rather than a wording gap. Not changed; decide after checking the query in a host with no other presentation skill. No false triggers on the backend queries.

Two validation queries are borderline and swing between runs with the same description (the modal focus and reduced-motion audit query triggered 2/3, 0/3, 1/5 and 3/5 across runs; the 40-column table query 2/3, 0/3, 4/5 and 4/5). Compare descriptions with at least 5 runs per query, and read a single 0/3 on a borderline query as noise until a second run agrees. Every should-not-trigger query stayed at 0 triggers in all runs.

The historical description was tuned after seeing which validation queries were borderline. Treat its 8/8 as optimistic and collect fresh queries before the next change.

### Version 1.4.3 shortening (unmeasured)

Version 1.4.3 shortened the description from 1167 to 875 characters to fit the 1024-character limit. For a new measurement, run the main and validation sets plus a new unseen set, 5 runs per query, with only one copy of the skill visible.
