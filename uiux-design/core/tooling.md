# Tooling

Node.js 18+ optional CLI, no runtime dependencies. Run inside the target project, substituting the installed absolute skill path:

```sh
node /path/uiux-design/scripts/uiux.mjs init
node /path/uiux-design/scripts/uiux.mjs scan
node /path/uiux-design/scripts/uiux.mjs list
node /path/uiux-design/scripts/uiux.mjs add 0 entity.json
node /path/uiux-design/scripts/uiux.mjs append-check 1 sidebar check.json
node /path/uiux-design/scripts/uiux.mjs patch 2 sidebar toggle patch.json
node /path/uiux-design/scripts/uiux.mjs report
node /path/uiux-design/scripts/uiux.mjs templates information
```

Fast path for existing projects (no revision needed, text output, `--json` for machines): `uiux.mjs status` reports what changed in git since `.uiux/registry.json` was last committed plus uncommitted work, and which saved checks depend on those files; `uiux.mjs sync` marks exactly those checks stale; `uiux.mjs check` runs deterministic static checks (invisible focus, `transition: all`, slow or linear transitions, missing reduced-motion, native alert/confirm, images without alt, clickable divs, blocked zoom, missing lang, truncated chart axes, colour/radius/font-size sprawl, side padding too tight for the corner radius, nested rounded shapes that are not concentric (HTML plus simple class/tag/id CSS rules, direct parent and child only), very light text colours, form fields and icon-only buttons without names, and for Swift, Kotlin and Dart: reduce-motion handling, unlabelled images/icons, tiny fixed font sizes, inline colour sprawl; Android layout XML under res/layout*: unlabelled images and fields, text not in sp, tap targets under 48dp, very light text; React Native: unlabelled images and inputs, tappables without a role, reduce-motion, tiny or very light text) , CSS custom properties resolved for text contrast, tap targets under 24px, CJK typography (italic, negative tracking, tight body leading, no CJK font, wrong lang) and, in Tailwind projects, the same rules on utility classes) and prints a prioritised plain-language list with file:line. Static results are candidates, not coverage.

`uiux.mjs check --render FILE|http://localhost:PORT/path [--widths 375,1280] [--out DIR]` also opens the page in a headless browser through an already-installed Playwright (project, this skill, global npm, or `UIUX_PLAYWRIGHT=path`; `UIUX_PLAYWRIGHT=off` disables it; `CHROME_PATH` picks a browser). It measures text contrast on the real background, horizontal overflow, controls under 24px, small text, console errors, focus that does not change on Tab, and animations still running under reduced motion; screenshots go to a temporary directory unless `--out` is given. Only the first screen state is measured. Localhost and project files only.

`uiux.mjs check --fix [all|NUMBERS|IDS|SEVERITY]` previews low-risk fixes as a diff: a shared `:focus-visible` outline, a reduced-motion block, and removing zoom blocking. `--apply` writes them. Protected registry files and files with uncommitted edits are never changed; findings that need judgement are listed as not changed.
Always read current revision before mutations; examples use sequential illustrative revisions. JSON input for add:

```json
{
  "id": "sidebar",
  "component": "Sidebar",
  "context": "home",
  "sourceFiles": ["src/Sidebar.tsx"],
  "checks": [
    { "id": "appearance", "dimension": "visual", "subject": "layout" },
    { "id": "toggle", "dimension": "motion", "subject": "open-close" }
  ]
}
```

Write commands take `.uiux/.write.lock`. A lock with a dead PID is reclaimed automatically. A lock without a valid PID is reclaimed after 10 minutes. Project-relative paths are normalized (`./src/a.ts`, `src\\a.ts` and `src/a.ts` are the same file).
Patch changes a single check; retain evidence only if still valid. Gate status pass requires a reason and matching evidence paths; verified also requires actual visual evidence and relevant gate dispositions. CLI validates metadata shape, not authenticity. Record actual artifact and environment in evidence descriptions or linked reports.
Use `scope REV limitations.json` with a JSON array of unresolved scope limitations (empty only after documented discovery). Use `invalidate REV changed-paths.json` with changed project-relative paths, or ["*"] for uncertain dependency coverage. Static scan only finds candidates; never infer coverage.
Legacy migration: after init/list, run `migrate REV` once; imports .motion/registry.json grouped by exact component/context, preserves legacy record in each check, marks it stale, preserves original files. No sync. Inspect .motion tokens, config, decisions, locks, evidence and handoff manually before adopting them; never silently replace .uiux defaults or existing state. For old projects needing legacy CLI, use modules/motion/scripts/motion.mjs; do not run it as a synchronized writer.
The optional bundled browser.mjs (modules/motion/scripts/) uses target-project Playwright for initial local DOM/screenshot discovery; host browser or explicit test scenarios are needed for actual responsive and interaction tests. Use actual screenshots/recordings and traces for review. Open assets/templates HTML/SVG locally or the bundled motion playground; create tailored prototypes where needed. No automatic external asset fetching. A lock left by an interrupted process should only be removed after confirming no writer is active.

## Spec sheet

`node /path/uiux-design/scripts/spec.mjs init spec.json | validate spec.json | build spec.json sheet.html | check sheet.html | approve spec.json --by NAME --quote "..." [--html sheet.html]`. Generates and verifies the single-file design spec sheet described in workflows/design/spec-sheet.md. `spec.mjs import TOKENS.json OUT.json [--dark DARK.json]` and `export SPEC.json css|tailwind|tailwind3|dtcg [OUT]` convert between the spec and W3C design tokens, CSS variables and Tailwind (see the spec sheet workflow). `check` fails on invalid JSON, numbers that differ from the JSON, external resources, or an approval marker that does not match the JSON. `approve` records the user's own words; it cannot verify them, so only run it after the user actually approved.

## Context and contract

From project root: node /path/uiux-design/scripts/context.mjs plan context.json ; node /path/uiux-design/scripts/context.mjs contract-check design-contract.json ; node /path/uiux-design/scripts/context.mjs templates context.json [query]. These commands read files and print JSON, never modify product files or persist authorization. Context plan validates explicit fields and applies conservative defaults; it does not infer natural language, inspect project source or grant permission. See example files under assets/defaults. Use the existing CLI separately for registry operations.

## Activation and preferences

Optional read-only commands: node /path/uiux-design/scripts/activation.mjs plan task.json --project-root /path/project ; node /path/uiux-design/scripts/activation.mjs resolve task.json. Optional --global-file FILE overrides default home preference file. Structured task JSON describes relevance, scope, request and domains; see assets/defaults/activation-task.example.json. No files created; run context routing separately for L2–L4. Host discovery and actual authorization remain independent.

## Design resources

Optional provider.mjs search QUERY, locate ID, fetch ID --allow-network. Search/locate offline and read-only; fetch prints bounded pinned source as untrusted text. No install, execution, persistent cache or project writes. provider-index.mjs LOCAL_CHECKOUT FULL_SHA prints candidate index for reviewed refresh. See integrations/providers/ui-moments/guide.md.

## Reliability and evidence

- `uiux.mjs status` previews affected checks; `sync` applies the same impact analysis, conservatively treating unknown baselines as stale. Repeated sync preserves earlier evidence.
- `uiux.mjs checkpoint REV` marks affected checks stale and records the current source baseline. Use the current registry revision. Run it as a separate command and check its exit status before recording new verification. Without Git, fingerprints cover registered files and the UIUX design system. Register other shared inputs as dependencies.
- `uiux.mjs evidence-record ENTITY PATH TYPE ENV SCENARIO` emits an evidence JSON object for a real artifact. Types: source, screenshot, recording, test, trace, manual-review. Include it in the check and link passing gates to its path; never invent the file or capture metadata.
- `uiux.mjs evidence` audits artifact and source fingerprints, gate suitability and baseline freshness. `report` distinguishes recordedComplete from integrityComplete. Old records are preserved but unverified metadata requires revalidation. Hashes are not independent proof of a rendered test.
- Activation/context callers may supply loadedPaths; readPlan excludes these and requiredPaths retains the complete requirements.
