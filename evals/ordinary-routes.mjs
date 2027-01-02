import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const fixture = new URL("../uiux-design/tests/fixtures/ordinary-requests.json", import.meta.url);
const currentSkill = fileURLToPath(new URL("../uiux-design/", import.meta.url));

export function activationInput(c) {
  return { relevance: c.relevance ?? "direct", request: c.request ?? "auto", scope: c.scope ?? "feature" };
}

// These classifications are supplied by the evaluator, never inferred from the prompt.
// Keep the legacy fallback for baseline comparisons and honor explicit target evidence.
export function classifiedContext(c) {
  return {
    schemaVersion: 1,
    productTypes: c.product ? [c.product] : [],
    platforms: c.platform ? [c.platform] : [],
    inputs: c.inputs ?? [],
    intent: c.intent,
    existing: c.existing ?? (c.intent === "create" ? "unknown" : "yes"),
    authorization: c.authorization ?? "implementation-requested",
    scope: c.scope ?? "feature",
    impact: c.impact ?? "low",
    domains: c.domains ?? [],
  };
}

const hash = (value) => createHash("sha256").update(value).digest("hex");

async function report(cases, skillRoot) {
  const { planActivation, resolvePreferences } = await import(
    pathToFileURL(path.join(skillRoot, "scripts/activation-core.mjs"))
  );
  const { route } = await import(pathToFileURL(path.join(skillRoot, "scripts/context-core.mjs")));
  const read = (file) => fs.readFileSync(path.join(skillRoot, file), "utf8").replaceAll("\r\n", "\n");
  const settings = resolvePreferences();
  const fileBytes = {};
  const rows = cases.map((c) => {
    const input = activationInput(c);
    const activation = planActivation(input, settings);
    const context = activation.level >= 2 ? classifiedContext(c) : null;
    const routed = context ? route({ ...context, loadedPaths: activation.readPlan }) : null;
    const paths = [...new Set([...activation.readPlan, ...(routed?.readPlan ?? [])])];
    for (const file of paths) fileBytes[file] ??= Buffer.byteLength(read(file), "utf8");
    return {
      id: c.id,
      activationInput: input,
      level: activation.level,
      context,
      domains: routed?.domains ?? [],
      stage: routed?.stage ?? null,
      productionEligible: routed?.productionEligible ?? false,
      paths,
      bytes: paths.reduce((total, file) => total + fileBytes[file], 0),
    };
  });
  const entry = read("SKILL.md");
  return {
    entrySha256: hash(entry),
    entryLines: entry.trimEnd().split("\n").length,
    inputSha256: hash(JSON.stringify(cases.map(({ query, evidence }) => ({ query, evidence })))),
    fileBytes,
    rows,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const cases = JSON.parse(fs.readFileSync(fixture, "utf8"));
  console.log(JSON.stringify(await report(cases, path.resolve(process.argv[2] ?? currentSkill)), null, 2));
}
