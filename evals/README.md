# Description trigger evaluations

Queries used to measure whether the `description` in `uiux-design/SKILL.md` makes an agent consult the skill.

- `description-triggers.json` — 20 queries (10 should trigger, 10 near-misses that should not). Used for optimization.
- `description-triggers-validation.json` — 8 queries the optimizer never saw. Use it to check for overfitting. (Seen during tuning since 1.4.0.)
- `description-triggers-fresh.json` — 16 queries (8 should trigger, 8 should not) written after the 1.4.0 tuning and never used to change the description. Keep it unseen: if a future change is tuned against it, write a new set.

Re-run with the `skill-creator` description optimizer (`scripts.run_loop` / `scripts.run_eval`, needs the `claude` CLI). Two things distorted our first runs, so check them before trusting a score:

1. **Duplicate installed copy.** If an identical copy of this skill is already installed in the host, it competes with the temporary command the harness injects, and trigger rates collapse. Make sure only one copy is visible during the run.
2. **Shared command directory.** The harness writes one temporary command per worker. If parallel workers share a project directory, each run sees the others' identical commands and only one in N can count as a trigger. Give every run its own project directory.

When a score looks implausibly extreme (for example 0% recall), reproduce one query by hand with `claude -p` before changing the description. Avoid copying wording from the queries into the description; check any change against the validation file.

## Results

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

Description with the information-hierarchy sentence (current, 5 runs per query, only one copy of the skill visible): main set 20/20 (48/50 positive runs), validation 8/8 (20/20), fresh set 16/16 (39/40 positive runs; the KPI table query went from 1/5 to 5/5). No should-not query triggered in any run (0/110). The fresh set was used to judge this change, so it is no longer unseen; write another set before the next description change.

A first pass of this run was discarded: a synced copy of the skill was installed in the host's skills directory and trigger rates collapsed (validation 0/20, several main queries 0/5), exactly the duplicate-copy distortion described above. It recovered once that copy was moved aside. Also, do not start a second evaluation loop while one is running: the two loops overlap and overwrite each other's output files.

Second fresh set, `description-triggers-fresh-2.json` (16 queries written after the change above and not used to tune anything; 5 runs each, one copy of the skill visible):

| Description                          | Should-trigger (8) | Triggers over 40 runs | Should-not (8) | Triggers over 40 runs |
| ------------------------------------ | ------------------ | --------------------- | -------------- | --------------------- |
| Current (with information hierarchy) | 7/8 queries pass   | 35                    | 8/8 pass       | 0                     |
| Previous (without that sentence)     | 6/8 queries pass   | 32                    | 8/8 pass       | 0                     |

The hierarchy sentence helped: the customer report email query went from 2/5 to 5/5. The shared miss is a request to restyle a 10-slide investor deck (0/5 under both descriptions). Slide decks are covered by the description only as "visual presentation in documents or slides", and in a host that also offers a presentation-file skill the agent may route such requests there instead, so this miss may reflect skill competition rather than a wording gap. Not changed; decide after checking the query in a host with no other presentation skill. No false triggers on the backend queries.

Two validation queries are borderline and swing between runs with the same description (the modal focus and reduced-motion audit query triggered 2/3, 0/3, 1/5 and 3/5 across runs; the 40-column table query 2/3, 0/3, 4/5 and 4/5). Compare descriptions with at least 5 runs per query, and read a single 0/3 on a borderline query as noise until a second run agrees. Every should-not-trigger query stayed at 0 triggers in all runs.

The current description was tuned after seeing which validation queries were borderline. It states the categories generally (accessibility and motion handling of dialogs, menus and forms; reorganizing dense or wide data and layouts) without reusing query wording, but the validation set is no longer fully unseen: treat its 8/8 as optimistic and collect fresh queries before the next change.

## 1.4.3: shortened description (not yet measured)

The description was shortened from 1167 to 875 characters to fit the 1024-character limit. Every category is kept, but the wording changed, so the scores above no longer describe the current text. Before the next change, run the main and validation sets plus a new unseen set, 5 runs per query, with only one copy of the skill visible.
