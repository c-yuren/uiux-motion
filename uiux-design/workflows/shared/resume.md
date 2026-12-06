# Resume

1. Read `.uiux/task-state.json`, the design contract and checkpoint: recover previous scope, intent, stage and permission. Do not inherit outdated authorization, and do not write if scope is ambiguous.
2. Run `node <this skill>/scripts/uiux.mjs status`. It lists what changed in git since the saved design state (including other people's commits and uncommitted work) and which saved checks depend on those files. If it lists any, run `uiux.mjs sync` to mark them stale, then revalidate them before relying on old evidence. A teammate's change to a file you do not own can still invalidate your check if the entity depends on it.
3. Continue only the remaining approved work. Decisions still marked proposed stay proposals until the user approves them; ask once, clearly, instead of implementing them.
4. Preserve other agents' modifications and uncommitted work. After authorized edits and before saving new verification, get the current revision from `uiux.mjs list` and run `uiux.mjs checkpoint REV`. Record fresh evidence and update task state before finishing.
5. Open your reply with where things stand in one or two lines (done, in progress, waiting on the user), then the usual report order.

If the baseline is unknown, sync conservatively marks saved checks stale. Verify actual behavior before recording fresh evidence.
