# Acceptance

Prior motion requirements Q1–Q20 remain required; see [acceptance.md](acceptance.md). The canonical skill is `uiux-design`, with no mandatory MCP.

## Scenarios

| Scenario | Required evidence |
|---|---|
| Install single skill and route motion-only | Host loads bundled motion files; no sibling dependency |
| Visual redesign and ambient effects | Render at narrow/wide, theme/contrast, reduced-motion and pause tests |
| Information creative encoding | Verify source values and boundary cases, labels, accessible alternatives |
| Full review | Distinct entities/checks, missing opportunities, manual approval, coverage limits |
| Incremental and migration | Revision checks, stale evidence, exact grouping, preserved legacy files and locks |
| Template intelligence | Local catalog, independent editable assets, external provenance/license checks, original alternative |
| Cross-agent handoff | Second host reads registry and decisions, detects conflicts, continues remaining items |
| Print/report extension | Actual rendered output and fidelity |
| Performance/regression | Actual browser or native target tests, not only static review |
| Context routing | Independent mixed product/platform profiles; local adjustment stays minimal; existing-design baseline; no scope expansion; design-only/read-only never writes; produce-only respects the design; high-impact changes need approval; full product refinement loads audit and all relevant dimensions; contract handoff and deviation; context-filtered template search |
| Activation | L0 unrelated, L1 indirect, L2 local, L3 feature, L4 full scope; manual/off/force and caps; per-field preference inheritance; project isolation; no write authority; duplicate-session reuse; narrow loading |
| Design resources | All 884 snapshot entries indexed with unique IDs; counts, lexical search, group/native filters; pinned source and license references; unsafe path/repository/revision rejection; no network without `--allow-network` |

## Automated coverage

Run from the repository root:

```sh
npm install      # dev dependencies only (ajv, prettier); the skill itself has none
npm run verify   # consistency check, formatting check, then all tests
```

`npm test` runs every `*.test.mjs` through `tools/run-tests.mjs`. It covers registry logic, the CLI (including lock recovery, revision conflicts, symlink refusal and scan limits), context routing, activation, the provider index and bounded fetch, schema validation of the shipped examples and of registries produced by the code, and the legacy `uiux-motion` entry points. `npm run check` verifies a single version across package, changelog and READMEs, identical bundled LICENSE/NOTICE, JSON syntax and relative Markdown links. CI runs these on Node 18, 20 and 22.

## Not covered by automation

Real agent end-to-end runs, actual source fetching, browser or native rendering, animation playback and host-specific skill discovery must be exercised in suitable environments. Indexed metadata implies no code reuse or license clearance.
