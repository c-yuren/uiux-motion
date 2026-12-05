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

## Follow-up: vague request with the new `check` / `status` commands

Prompt: "Something feels off about this app. Can you look into it and fix what's worth fixing?" (fixture app, one run each.)

| | With skill | Without skill |
| --- | --- | --- |
| Diff size | 81 added / 30 removed | 115 added / 44 removed |
| Brand header (locked) | untouched | untouched |
| Rendered check | headless Chrome at 1000px and 380px, before and after | none (only `node --check`) |
| Re-ran `check` after fixing | yes: fix-first items 2 to 0 | n/a |
| "Left alone and why" | listed (colour/radius tokens, sidebar items, Tab trap) | listed (Send, activity data, save stub) |
| Report | 583 words, numbered, plain language | 502 words, grouped, plain language |

Both fixed the planted defects (chart axis, focus, modal motion, alert, empty state, contrast). The skill run kept a
smaller footprint, verified in a real render, and deferred wider items (token consolidation, restructuring the sidebar)
instead of doing them unasked; the baseline went further (sidebar to links, Tab trap) without rendering anything.
Single run per cell, so treat the difference in style and verification as indicative only.

## Follow-up: process check after wiring `status`/`sync`/`check` into the workflows

One run each with the updated skill; agents listed the skill files they opened and commands they ran.

| Case | Files opened beyond SKILL.md | Commands | Outcome (verified in the project directory) |
| --- | --- | --- | --- |
| adjust-single-button-hover | existing/guide, existing/adjust, core/quality, modules/motion/guide and reference | status, check, check | one rule added to `styles.css`, 2 lines in 1 file; Send button and header untouched |
| audit-readonly-whole-app | shared/audit, core/audit, quality, routing, operations, context-selection, existing/guide | status, check | `git status` clean; 18 numbered findings with where, why, fix and size; protected header named; unrun checks listed; asks which numbers to fix |
| resume-after-handoff | shared/resume, existing/guide, existing/refine, quality, motion/guide | status, sync, status | `profile-form` and `brand-header` checks marked stale in the registry; D3 left as proposal; D2 implemented with reduced-motion handling |

Compared with the earlier runs, adjust and audit now open their workflow files (previously SKILL.md only), and the resume
run no longer misses the stale `profile-form` check that both earlier runs skipped. Single runs; indicative only.

## Follow-up: spec sheet request

Prompt: "Before anyone builds anything more, I want a design spec sheet for this app that I can open in a browser ... with a machine-readable version a coding agent can use later. Don't start any implementation." One run with the skill.

- Followed the new workflow (`spec-sheet.md`, `status`, `check`, `init`, `validate`, `build`, `check`); never ran `approve`.
- Product files untouched (`git status` showed only the new `.uiux/`); sheet and JSON placed under `.uiux/proposals/design-spec/`, handoff note under `.uiux/tasks/`.
- `spec.mjs check` passes on the produced sheet; the sheet loads with no console errors and no horizontal overflow, light and dark.
- Reported eight numbered decisions for the user and stayed at `approval.status: pending`.
- Gaps the run exposed, since fixed: the generator had no `selected` state and no place for open questions or locked items (now optional `selected` state and `openQuestions` / `locked` / `unsupportedByThisSheet` review notes shown on the sheet). The agent also found that sidebar containers, charts and activity lists cannot be rendered by the six supported component types; it recorded them as unsupported instead of faking them.
