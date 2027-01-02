# UIUX Design 1.5.0

English | [繁體中文](README.zh-TW.md)

A unified agent skill for visual, information, motion and interaction design, creative exploration, aesthetic judgment, templates and systematic UI/UX refinement. One skill, seven specialist modules loaded on demand.

**The repository keeps its original name, uiux-motion.** The canonical installable skill is [`uiux-design/`](uiux-design/SKILL.md). The earlier motion tooling is kept in `uiux-motion/` only as thin compatibility wrappers; it is not a second skill.

## Install / upgrade

Clone or pull this repository and copy **`uiux-design/`** (the directory containing `SKILL.md`) into your agent's skills directory. Remove or disable an older installed uiux-motion skill only after confirming the new copy works, and never delete a project's `.motion` data. No mandatory MCP. For hosts without skill discovery, ask the agent to read `uiux-design/SKILL.md`.

Recommended: install at user level and rely on relevance-based L0–L4 activation with per-project state; do not paste the whole skill into always-on instructions. See the [host install guide](uiux-design/integrations/global-install.md), [activation policy](uiux-design/core/activation.md) and [configuration](uiux-design/core/configuration.md). Nothing configures a host automatically and no background service runs; project-level pinning remains supported.

## Usage

- Use [Aesthetics](uiux-design/modules/aesthetics/guide.md) to compare these two versions. Which fits our brand better, what feels generic, and what should we keep? Give feedback only.
- Use uiux-design to redesign the visual presentation of this dashboard.
- Build a course signup form. Add order details. Make this page easier to use.
- Use uiux-design in motion mode to refine all existing interaction animations.
- Use uiux-design to audit the entire application, including missing feedback and visual opportunities.
- Use uiux-design to compare several original approaches and show interactive previews before changing code.

Visual also covers presentation animation and ambient materials; Motion focuses on operation and state. Use the product, main action, platform and visible evidence to select [design criteria](uiux-design/modules/aesthetics/criteria.md), with one on-demand guide per topic: [dashboard redesign](uiux-design/modules/information/dashboard-redesign.md), [color roles](uiux-design/modules/visual/color-roles.md), [surfaces](uiux-design/modules/visual/surfaces.md), [navigation](uiux-design/modules/interaction/navigation-patterns.md), [feedback](uiux-design/modules/interaction/feedback-patterns.md) and [loading](uiux-design/modules/motion/references/loading.md). They never widen a local fix. The skill supports item-by-item full or incremental audits, smart templates, design systems and cross-agent handoff.

Ordinary requests can express UI intent without naming the skill. After selection, use the project, page goal, main action, platform, input and existing visual patterns to choose guides. A specified local fix takes the short path and a feedback-only request stays read-only. See [context selection](uiux-design/profiles/context-selection.md) and [routing](uiux-design/core/routing.md).

Hosts decide discovery from the copy they can see. Compare its metadata and resolved file with this project before attributing behavior to the project version. An explicit read of the workspace copy is available when the host allows it. The optional CLI checks structured routes. See [blind evaluation and static comparison](evals/README.md#ordinary-requests-in-traditional-chinese).

## How it decides what to do

Profiles separate product purpose from platform and medium. The intent is one of Create, Extend, Adjust, Refine, Redesign, Repair, Audit, Explore, Validate, Migrate, System, Learn or Resume. Design and Produce are independent stages: a simple local fix needs no full contract, and design-only or read-only tasks never authorize product writes. Natural-language classification and the design itself remain the agent's responsibility. See [context architecture](docs/context-architecture.md) and [context selection](uiux-design/profiles/context-selection.md).

## Design resources

[UI Moments](uiux-design/integrations/providers/ui-moments/guide.md) is an optional external reference provider: 884 indexed entries at a pinned source revision (metadata only), offline lexical search, source and license lookup, and explicit bounded network retrieval. No mandatory MCP or library installation. A host that exposes only `SKILL.md` can follow the public provider link if authorized, but cannot use the local index or scripts without file access.

## Optional CLI

Node.js 18+, no runtime dependencies. The unified registry lives in the target project's `.uiux/` directory:

```sh
node /path/to/uiux-design/scripts/uiux.mjs init
node /path/to/uiux-design/scripts/uiux.mjs migrate REV   # only if .motion/registry.json exists; read REV with `list`
node /path/to/uiux-design/scripts/uiux.mjs report
```

Migration is non-destructive and marks old evidence for revalidation. More: [architecture](docs/architecture.md), [skill](uiux-design/SKILL.md), [tooling](uiux-design/core/tooling.md), [acceptance](docs/unified-acceptance.md).

## Existing projects and spec sheets

Read-only helpers for improving something that already exists (text output, `--json` for machines):

```sh
node /path/to/uiux-design/scripts/uiux.mjs check     # prioritised, plain-language list of likely design/UX problems with file:line
node /path/to/uiux-design/scripts/uiux.mjs status    # what changed since the last saved design state, and which saved checks that affects
node /path/to/uiux-design/scripts/uiux.mjs sync      # mark those checks stale (writes .uiux/registry.json only)
```

`check` is a static scan (web, Swift, Kotlin, Dart, Android layout XML, React Native); it lists candidates, not coverage. To get a reviewable design spec before any implementation, the skill can generate a single-file HTML sheet (all component states, light and dark, tokens, contrast, grid and spec overlays) with the machine-readable JSON embedded and a pending-approval gate: `node /path/to/uiux-design/scripts/spec.mjs init|validate|build|check|approve`. A built example is in [`uiux-design/assets/examples/design-spec.example.html`](uiux-design/assets/examples/design-spec.example.html); rules are in [spec-sheet.md](uiux-design/workflows/design/spec-sheet.md).

## Development

```sh
npm install        # dev dependencies only: ajv, prettier
npm test           # all tests (Node 18+)
npm run check      # version, LICENSE/NOTICE copies, JSON, Markdown links
npm run format     # prettier for *.mjs; `npm run format:check` verifies
npm run verify     # check + format:check + test, same as CI
```

The release version lives in `package.json`; `npm run check` fails if CHANGELOG or either README disagrees. See the [CHANGELOG](CHANGELOG.md).

## License

Original project materials are licensed under the [Apache License, Version 2.0](LICENSE) (SPDX: Apache-2.0). See [NOTICE](NOTICE) for attribution. The independently installable `uiux-design/` directory includes its own copy of these files. Third-party materials retain their respective licenses; see the [UI Moments MIT notice](uiux-design/integrations/providers/ui-moments/LICENSE.ui-moments) and [upstream credits](https://github.com/guanmo-ai/ui-moments/blob/cd49fd207d9333d3c442ffdbf39a9b3b055d358f/CREDITS.md). This license does not relicense referenced third-party assets or code.
