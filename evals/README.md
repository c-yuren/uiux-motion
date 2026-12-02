# Description trigger evaluations

Queries used to measure whether the `description` in `uiux-design/SKILL.md` makes an agent consult the skill.

- `description-triggers.json` — 20 queries (10 should trigger, 10 near-misses that should not). Used for optimization.
- `description-triggers-validation.json` — 8 queries the optimizer never saw. Use it to check for overfitting.

Re-run with the `skill-creator` description optimizer (`scripts.run_loop` / `scripts.run_eval`, needs the `claude` CLI). Two things distorted our first runs, so check them before trusting a score:

1. **Duplicate installed copy.** If an identical copy of this skill is already installed in the host, it competes with the temporary command the harness injects, and trigger rates collapse. Make sure only one copy is visible during the run.
2. **Shared command directory.** The harness writes one temporary command per worker. If parallel workers share a project directory, each run sees the others' identical commands and only one in N can count as a trigger. Give every run its own project directory.

When a score looks implausibly extreme (for example 0% recall), reproduce one query by hand with `claude -p` before changing the description. Avoid copying wording from the queries into the description; check any change against the validation file.
