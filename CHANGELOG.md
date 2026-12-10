# Changelog

## 1.5.0 — Rendered checks, safe fixes, Tailwind and design tokens

- `check --render FILE|localhost URL`: opens the page in a headless browser through an already-installed Playwright and measures text contrast on the real background, sideways overflow, controls under 24px, small text, console errors, focus that does not change on Tab, and animations still running under reduced motion, with screenshots per width. Installs nothing; explains how to enable it when Playwright or a browser is missing. Localhost and project files only.
- `check --fix`: previews low-risk fixes as a diff (shared `:focus-visible` outline, reduced-motion block, removing zoom blocking); `--apply` writes them. Never touches protected or uncommitted files; judgement calls stay findings.
- Tailwind projects: `check` reads utility classes for light text (unless on a dark background), small controls, `outline-none` without a focus ring, `transition-all`, tiny arbitrary text sizes, missing `motion-reduce:` variants, and CJK italic, tracking and leading. Only runs when the project shows Tailwind.
- Design tokens: `spec.mjs import` reads W3C Design Tokens (Figma variables, Tokens Studio) into a spec, including aliases, units, colour objects, typography and dark mode; `spec.mjs export` writes CSS variables, Tailwind v4 `@theme`, Tailwind v3 `theme.extend` or DTCG. Round trips are lossless for the spec's token sections.
- New `modules/visual/slides.md` for creating, restyling and reviewing decks alongside file-format skills, added to the SKILL.md task table; `cjk.md` gains native app notes (locale and glyphs, fonts, line height, IME) for SwiftUI, Compose and Flutter.

## 1.4.4 — Sharper check, CJK typography, shorter entry file

- `check` resolves CSS custom properties for text contrast (`color: var(--muted)` was invisible to it), using the first definition so dark-theme overrides do not hide light-theme problems.
- `check` flags tap and click targets under 24px (WCAG 2.2), unless padded or inline.
- `check` flags Chinese, Japanese and Korean typography problems: italic, negative letter-spacing, body line height under 1.5, no CJK font in any stack, and CJK content on a page declared as another language. These rules need real CJK content (at least 20 characters and a tenth of the visible letters), so a few sample glyphs on a Latin page do not trigger them.
- New `modules/visual/cjk.md`: language and font stacks, setting text, line breaking, punctuation, long strings and IME composition. Linked from the visual guide and from SKILL.md.
- SKILL.md is about 11% shorter: the capability fallback, minimum bar and start steps no longer repeat the same permission, confirmation and verification rules; every rule and link is kept.

## 1.4.3 — Description limit and design-quality evaluation

- The skill description is now 875 characters (was 1167). The Agent Skills specification caps it at 1024, and hosts can reject a longer one on upload. Same trigger categories, tighter wording; not yet re-measured with the trigger sets (see `evals/README.md`).
- `npm run check` now fails when the description exceeds 1024 characters.
- New `evals/design-quality/`: tasks and a blind pairwise protocol that compare the rendered result with and without the skill, because the existing evaluations mostly measure safe behaviour and barely separate the two.

## 1.4.2 — Core reliability

- Unified impact analysis, idempotent invalidation, checkpoint fingerprints and safer Git path handling.
- Protected registry decision guards; canonical design-hash approval and deterministic HTML integrity checks.
- Evidence artifact/source fingerprints, gate-specific evidence checks, and separate integrity reporting.
- Improved provider search, loaded-reference reuse and limited-host fallback.
- Added regression tests and cross-platform CI matrix; release is subject to passing checks.
- Checkpointed edits remain current when committed, and changes to the UIUX design system invalidate affected evidence.

## 1.4.1 — Description: information hierarchy

- The skill description now names information hierarchy (what to emphasize, group or simplify in tables, reports and dashboards) so requests about scannable tables and report layouts trigger the skill. A quarterly KPI table query went from 1/5 to 5/5 triggers, and a customer report email query from 2/5 to 5/5.
- Added two fresh trigger-evaluation query sets (`evals/description-triggers-fresh.json`, `evals/description-triggers-fresh-2.json`, 32 queries) and recorded results; no should-not query triggered in any run. A request to restyle a slide deck still misses and is documented as an open question.
- `evals/README.md` notes that an installed duplicate copy of the skill, or two evaluation loops running at once, invalidates a run.

## 1.4.0 — Existing-project workflow, spec sheet and geometry

- Added `uiux.mjs check` (plain-language prioritised static review of an existing project), `status` (what changed since the last saved design state and which checks it affects) and `sync` (mark those checks stale).
- `check` also flags very light text, unlabelled form fields and icon-only buttons, and has first rules for Swift, Kotlin, Dart, Android layout XML (res/layout*) and React Native sources.
- `check` ignores comments (documentation examples), compiled output (sourceMappingURL), TypeScript generics and spread props, and skips SCSS/LESS variable definitions; tuned against real packages (react-native-paper, @react-navigation/elements, Pico CSS).
- Resume and audit workflows now use `status`/`sync`/`check`; audit reports are written for people (grouped, numbered, with why and fix size). SKILL.md is shorter (resource discovery details moved to the provider guide).
- Design spec sheet: `scripts/spec.mjs` (init, validate, build, check, approve) generates a self-contained single-file HTML spec from one JSON (colour, type, space, radius, motion, full seven-state component matrix with live instances, contrast table, grid and spec-inspection overlays, light/dark, breakpoints) with the JSON embedded as the machine-readable contract and a pending-approval gate; `workflows/design/spec-sheet.md` defines the fixed rules and the changeable defaults.
- New `modules/visual/geometry.md` (radius against padding, icons and labels, concentric nested radii, rings, platform notes); `check` flags padding that crowds a corner radius and spec validation warns on the same.
- Spec sheet has a "Shape and radius" section (radius against side padding with a counter-example, icon-only proportion, concentric nested radii), generated from the tokens and re-verified by `check`.
- Nested radius checks: `check` flags rounded children whose radius is not the parent's radius minus gap (or square corners that poke at a tight gap) using HTML plus simple CSS rules, with the measured numbers in the report; spec components can list `contains` and `validate` warns the same way.
- Description: added coverage for reviewing or fixing how existing components behave (dialogs, menus, forms: accessibility, motion) and reorganizing dense or wide data and layouts; re-evaluated (see `evals/README.md`).
- Existing-work guidance now starts with a four-step quick path (look, tell, change, prove) and a fixed plain-language report order.

## 1.3.2 — Existing-project behaviour

- SKILL.md: add a "Load by task" table so each intent's workflow, audit and quality files are read first, and an "Existing work: minimum bar" section (project locks, smallest scope, verify in a real render, state unverified checks).
- When a high-impact change cannot be confirmed, deliver isolated proposals under `.uiux/proposals/` and leave existing files untouched; mirrored in `workflows/existing/redesign.md` and `core/operations.md`.
- Design contract guide: copy the example, valid `authorization` values, run `context.mjs contract-check` before handoff.
- New `evals/existing-project/` fixture, five scenario cases and measurement script; results recorded there.

## 1.3.1 — Reliability and tooling

- Reclaim write locks left by crashed processes (dead pid or older than 10 minutes) and explain live-lock conflicts; shared by the unified and legacy motion CLIs.
- Normalize project-relative paths (`./`, backslashes, duplicate slashes) so `invalidate` no longer misses changed files; stored `sourceFiles`/`dependencies` are normalized too.
- `scan` stops walking once the candidate limit is reached.
- `uiux-motion/` is now thin wrappers around `uiux-design/modules/motion`; duplicated copies removed.
- Add `package.json`, cross-platform test runner, schema validation tests, consistency check, Prettier formatting and GitHub Actions CI (Node 18/20/22).
- More tests: CLI locks/revisions/symlinks/scan limit, bounded fetch, index builder, `--allow-network` gate.
- Repository formatted with Prettier; `.git-blame-ignore-revs` hides the reformat from `git blame` (`git config blame.ignoreRevsFile .git-blame-ignore-revs`).
- Skill description rewritten from a topic list into trigger conditions with an explicit skip rule; measured with the trigger evaluation sets in `evals/` (see its README for harness pitfalls).
- Documentation consolidated: version-stacked headings removed, full Traditional Chinese README, accurate acceptance status.

## 1.3.0 — Design resource discovery

- Optional UI Moments provider, pinned metadata index for 884 entries.
- Offline search and source/license resolution; explicit bounded source retrieval; reviewed local-checkout index refresh.
- Preserve existing modular architecture, original design alternatives and no mandatory dependencies.

## 1.2.1 — Global activation refinement

- Global-first optional native discovery, L0–L4 activation and duplicate workflow protection.
- Field-level preferences and project isolation; no changes to existing registry or config schema.
- Read-only activation resolver, host installation guide, examples and tests.

## 1.2.0 — Context-aware workflows

- Composable product, platform, input and medium profiles.
- Separate existing/new task intents and Design/Produce stages with explicit authorization boundaries.
- Lightweight local changes, Design Contract and optional deterministic context CLI.
- Contextual template ranking, examples, schemas and test cases. Existing registry and motion capabilities retained.

## 1.1.0 — Unified UIUX Design

- Canonical single skill uiux-design; preserve all prior motion reference files, assets, scripts, schemas and tests.
- Add visual, information, interaction, creativity and template modules.
- Add shared routing, design registry, quality and state protocols, local template catalog, previews and optional unified CLI.
- Non-destructive .motion registry migration; retain old tooling and project data. Visual/native runtime validation remains environment-dependent.

## 1.0.0 — UIUX Motion

- Unified motion skill entry, workflow routing, motion knowledge, exhaustive and incremental audit protocol.
- Optional local registry CLI, browser discovery, playground, schemas and tests.
- Explicit evidence, protection, handoff and partial-verification rules.
