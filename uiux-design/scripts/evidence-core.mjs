import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { analyzeChanges, changedPaths, affected } from "./inspect-core.mjs";
import { nonempty, normalizeCheck, paths, impactFiles } from "./core.mjs";

export const TYPES = ["source", "screenshot", "recording", "test", "trace", "manual-review"];
const isHash = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

export function fileHash(root, file) {
  const relative = paths([file])[0];
  const base = fs.realpathSync(root);
  const full = fs.realpathSync(path.resolve(base, relative));
  const rel = path.relative(base, full);
  if (path.isAbsolute(rel) || rel === ".." || rel.startsWith(".." + path.sep))
    throw Error("Evidence must remain inside the project");
  const stat = fs.statSync(full);
  if (!stat.isFile()) throw Error("Evidence must be a regular file");
  if (stat.size > 128 * 1024 * 1024) throw Error("Evidence exceeds 128 MiB");
  return createHash("sha256").update(fs.readFileSync(full)).digest("hex");
}

export function recordEvidence(root, registry, entityId, file, type, environment, scenario) {
  const entity = registry.entities.find((e) => e.id === entityId);
  if (!entity) throw Error("Unknown entity");
  if (!TYPES.includes(type) || !nonempty(environment) || !nonempty(scenario))
    throw Error("Evidence requires type, environment and scenario");
  const source = analyzeChanges(root, { entities: [entity] }).current;
  if (!hasSourceFiles(entity, source))
    throw Error("Register readable source files and dependencies before recording evidence");
  return {
    path: paths([file])[0],
    description: scenario,
    type,
    environment,
    scenario,
    capturedAt: new Date().toISOString(),
    sha256: fileHash(root, file),
    source,
  };
}

function hasSourceFiles(entity, source) {
  return (
    (entity.sourceFiles ?? []).length > 0 &&
    [...entity.sourceFiles, ...(entity.dependencies ?? [])].every((file) => isHash(source.fingerprints[file]))
  );
}

export function inspectEvidence(root, entity, item) {
  let sha;
  try {
    sha = fileHash(root, item.path);
  } catch (error) {
    return { path: item.path, status: "unavailable", reason: error.message };
  }
  if (
    !isHash(item.sha256) ||
    !item.source?.fingerprints ||
    !TYPES.includes(item.type) ||
    !nonempty(item.environment) ||
    !nonempty(item.scenario) ||
    !nonempty(item.capturedAt) ||
    !Number.isFinite(Date.parse(item.capturedAt))
  )
    return { path: item.path, status: "legacy", reason: "Missing integrity or capture metadata; revalidate" };
  if (sha !== item.sha256) return { path: item.path, status: "changed", reason: "Artifact fingerprint differs" };
  const { current, changes } = analyzeChanges(root, { entities: [entity], baseline: item.source });
  if (!hasSourceFiles(entity, current) || impactFiles(entity, changedPaths(changes)).length)
    return { path: item.path, status: "stale", reason: "Source or shared design changes require revalidation" };
  return { path: item.path, status: "intact", reason: "Artifact and registered source fingerprints match" };
}

const gateTypes = {
  functional: ["test", "recording", "manual-review"],
  visual: ["screenshot", "recording", "manual-review"],
  accessibility: ["test", "recording", "manual-review"],
  regression: ["test", "recording", "screenshot", "manual-review"],
  accuracy: ["test", "manual-review"],
  interruption: ["test", "recording"],
  performance: ["trace"],
};

export function checkEvidence(root, entity, check) {
  const evidence = check.evidence ?? [];
  const items = evidence.map((item) => inspectEvidence(root, entity, item));
  const issues = [];
  if (check.status === "verified") {
    try {
      normalizeCheck(check);
    } catch (error) {
      issues.push(error.message);
    }
  }
  for (const [gate, value] of Object.entries(check.gates ?? {})) {
    if (value.status !== "pass") continue;
    const allowed =
      gate === "visual" && check.dimension === "motion"
        ? ["recording"]
        : Object.hasOwn(gateTypes, gate)
          ? gateTypes[gate]
          : TYPES.filter((type) => type !== "source");
    if (
      !evidence.some(
        (item, i) => value.evidence?.includes(item.path) && items[i].status === "intact" && allowed.includes(item.type),
      )
    )
      issues.push("No intact suitable evidence for " + gate);
  }
  const intact = items.length > 0 && items.every((item) => item.status === "intact") && !issues.length;
  return { entity: entity.id, check: check.id, recordedStatus: check.status, items, issues, intact };
}

export function evidenceReport(root, registry) {
  const { changes } = analyzeChanges(root, registry);
  const impacted = new Set(affected(registry, changedPaths(changes)).map((h) => h.id));
  const checks = registry.entities.flatMap((entity) =>
    entity.checks
      .filter((check) => check.status === "verified" || check.evidence?.length)
      .map((check) => {
        const report = checkEvidence(root, entity, check);
        if (impacted.has(entity.id)) {
          report.intact = false;
          report.issues.push("Project baseline has changed or is unknown");
        }
        return report;
      }),
  );
  return {
    checks,
    integrityComplete: checks.length > 0 && checks.every((check) => check.intact),
    note: "Integrity and provenance checks only; cannot establish that a test ran or a design is correct.",
  };
}
