# Audit only

Read core/audit.md and quality.md. Start with `node <this skill>/scripts/uiux.mjs check` for a prioritised static list, then look at the real render, states and interactions yourself: the scan cannot see them and does not prove coverage. Discover scope, baseline, relevant dimensions and interactions. Record findings, coverage limitations and proposals. Do not modify product code. Registry/evidence may be written if within requested scope; no automatic production.

Report for a person, not a log: group findings as fix first / worth fixing / nice to have, numbered; for each give where it is, why it matters to someone using the product, and the suggested fix and its size. Say what is protected or intentional, what you could not check, and end by asking which numbers they want fixed.
