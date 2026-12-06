import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { snapshot, changesSince, affected } from "./inspect-core.mjs";
import { paths } from "./core.mjs";

export const TYPES = ["source", "screenshot", "recording", "test", "trace", "manual-review"];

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
  if (!TYPES.includes(type) || !environment?.trim() || !scenario?.trim())
    throw Error("Evidence requires type, environment and scenario");
  const source = snapshot(root, { entities: [entity] });
  if (!Object.keys(source.fingerprints).length || Object.values(source.fingerprints).includes(null))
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

export function inspectEvidence(root, entity, item, current = snapshot(root, { entities: [entity] })) {
  let sha;
  try {
    sha = fileHash(root, item.path);
  } catch (error) {
    return { path: item.path, status: "unavailable", reason: error.message };
  }
  if (!item.sha256 || !item.source || !TYPES.includes(item.type) || !item.environment || !item.scenario)
    return { path: item.path, status: "legacy", reason: "Missing integrity or capture metadata; revalidate" };
  if (sha !== item.sha256) return { path: item.path, status: "changed", reason: "Artifact fingerprint differs" };
  const expected = item.source.fingerprints ?? {};
  const keys = Object.keys(current.fingerprints);
  if (!keys.length || keys.length !== Object.keys(expected).length ||
      keys.some((k) => current.fingerprints[k] === null || current.fingerprints[k] !== expected[k]))
    return { path: item.path, status: "stale", reason: "Registered source fingerprints differ or are incomplete" };
  if (item.source.commit !== current.commit)
    return { path: item.path, status: "stale", reason: "Source revision changed; revalidate" };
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
  const current = snapshot(root, { entities: [entity] });
  const items = (check.evidence ?? []).map((item) => inspectEvidence(root, entity, item, current));
  const issues = [];
  for (const [gate, value] of Object.entries(check.gates ?? {})) {
    if (value.status !== "pass") continue;
    const allowed = gate === "visual" && check.dimension === "motion" ? ["recording"] : gateTypes[gate];
    if (!(check.evidence ?? []).some((item, i) =>
      value.evidence?.includes(item.path) && items[i].status === "intact" && (!allowed || allowed.includes(item.type))))
      issues.push("No intact suitable evidence for " + gate);
  }
  const intact = items.length > 0 && items.every((item) => item.status === "intact") && !issues.length;
  return { entity: entity.id, check: check.id, recordedStatus: check.status, items, issues, intact };
}

export function evidenceReport(root, registry) {
  const changes = changesSince(root, registry);
  const impacted = new Set(affected(registry, changes.unknown ? ["*"] : [...changes.committed, ...changes.dirty]).map((h) => h.id));
  const checks = registry.entities.flatMap((entity) =>
    entity.checks.filter((check) => check.status === "verified" || check.evidence?.length).map((check) => {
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
