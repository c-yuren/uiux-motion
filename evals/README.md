# Description trigger evaluations

Queries used to measure whether the `description` in `uiux-design/SKILL.md` makes an agent consult the skill.

- `description-triggers.json` — 20 queries (10 should trigger, 10 near-misses that should not). Used for optimization.
- `description-triggers-validation.json` — 8 queries the optimizer never saw. Use it to check for overfitting.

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

Two validation queries are borderline and swing between runs with the same description (the modal focus and reduced-motion audit query triggered 2/3, 0/3, 1/5 and 3/5 across runs; the 40-column table query 2/3, 0/3, 4/5 and 4/5). Compare descriptions with at least 5 runs per query, and read a single 0/3 on a borderline query as noise until a second run agrees. Every should-not-trigger query stayed at 0 triggers in all runs.

The current description was tuned after seeing which validation queries were borderline. It states the categories generally (accessibility and motion handling of dialogs, menus and forms; reorganizing dense or wide data and layouts) without reusing query wording, but the validation set is no longer fully unseen: treat its 8/8 as optimistic and collect fresh queries before the next change.
