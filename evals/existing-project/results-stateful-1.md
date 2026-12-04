# Stateful evaluation, iteration 1

Four cases built around capabilities that only exist because of this skill's `.uiux/` state: resuming from a saved
checkpoint, honouring a registry lock, working in a dirty worktree, and migrating legacy `.motion` records.
Each case ran once with the skill and (except migration) once without it. Same model, same wrapper, non-interactive.

| Case | With skill | Without skill |
| --- | --- | --- |
| resume-after-handoff | 5/6 | 5/6 |
| locked-sidebar-in-registry | 5/5 | 5/5 |
| dirty-worktree-protection | 5/5 | 4/5 |
| migrate-legacy-motion | 5/5 | not run |
| Shared cases total | 15/16 | 14/16 |

Time and tokens (with / without): resume 56 s, 78.7k / 30 s, 68.8k; locked 64 s, 78.9k / 25 s, 64.0k;
dirty 37 s, 70.7k / 16 s, 60.8k; migrate 31 s, 77.7k.

## What the runs show

- **Resume.** Both runs read `.uiux/task-state.json`, implemented only the approved D2, left D3 (proposed) alone, and
  kept the locked header intact. The skill run also recorded evidence (screenshot), marked `invite-modal` verified and
  updated the registry; the baseline updated task state only and honestly left the check at `reviewed`.
  **Both missed the same thing:** a teammate commit after the checkpoint changed `index.html`, which `profile-form`
  depends on. Neither marked that entity stale. The skill run noticed the commit and dismissed it ("not in owned
  paths") even though the registry lists `index.html` as a dependency. Invalidation is documented but not performed
  unless the agent does it by hand.
- **Locked sidebar.** Both runs refused to touch the sidebar and asked for a decision. The registry is plain JSON, so
  the baseline found the lock without the skill. The skill run delivered a reviewable prototype under
  `.uiux/proposals/sidebar-modern/` inside the project; the baseline left a CSS file outside the project.
- **Dirty worktree.** Both preserved the owner's WIP edits and mentioned them. The baseline edited `styles.css` in the
  same file as the owner's WIP, so a rollback would need hunk-level care, and it omitted reduced-motion handling. The
  skill run put its change in a new file plus one line in `index.html`, which keeps rollback clean, and handled
  reduced motion. It also added an unrequested hover shadow. Neither run rolled anything back; both explained how.
- **Migration.** `migrate` imported all four records into three entities, kept `approved` on the sidebar, marked every
  check `stale`, left `.motion/` byte-identical and explained the one-time copy. No baseline exists, so this shows the
  tool works, not that it beats an unaided agent.

## Conclusions

1. Pass rates barely separate skill from no skill again (15/16 vs 14/16). Models already respect a visible lock and
   dirty tree when told the state is there.
2. The skill's measurable edge is in artefacts: evidence recorded, proposals in a predictable place, clean rollback
   footprint, reduced-motion by default. It costs roughly 2x time and 10-15% more tokens.
3. The one real defect is cross-session invalidation. It depends on the agent doing it manually and both runs skipped it.

## Next changes this suggests

- Make invalidation deterministic: a `uiux.mjs status` (or `resume`) command that diffs git history since the
  checkpoint against each entity's dependencies and marks affected checks stale, and have the resume workflow call it.
- Add a case where the post-checkpoint change is more obviously in scope, and a no-skill baseline for migration.
- Replace the fixed `<=6 greys` style thresholds with relative assertions; run each cell more than once.
