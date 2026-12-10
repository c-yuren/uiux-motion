import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withLock } from "./lock.mjs";
import { renderInspect } from "./render-core.mjs";
import { planFixes, previewDiff, FIXABLE } from "./fix-core.mjs";
const SEVERITY_ORDER = { "fix-first": 0, "worth-fixing": 1, "nice-to-have": 2 };
import { recordEvidence, checkEvidence, evidenceReport } from "./evidence-core.mjs";
import {
  listFiles,
  inspectFiles,
  changesSince,
  analyzeChanges,
  changedPaths,
  projectNotes,
  affected,
  protectedEntities,
  renderCheck,
  renderStatus,
} from "./inspect-core.mjs";
import {
  emptyRegistry,
  addEntity,
  appendCheck,
  patchCheck,
  setScope,
  invalidate,
  migrate,
  summarize,
  requireRevision,
} from "./core.mjs";
const root = process.cwd(),
  dir = path.join(root, ".uiux"),
  reg = path.join(dir, "registry.json");
const asset = (f) => fileURLToPath(new URL("../" + f, import.meta.url));
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const print = (x) => console.log(JSON.stringify(x, null, 2));
function write(f, data) {
  const tmp = f + "." + process.pid + ".tmp";
  let created = false;
  try {
    const fd = fs.openSync(tmp, "wx");
    created = true;
    try {
      fs.writeFileSync(fd, JSON.stringify(data, null, 2) + "\n");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, f);
  } finally {
    if (created && fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}
const lock = (fn) => withLock(dir, fn);
function init() {
  lock(() => {
    const system = read(asset("assets/defaults/design-system.json"));
    system.motion.tokens = read(asset("modules/motion/assets/defaults/motion-tokens.json"));
    const values = {
      "registry.json": emptyRegistry(),
      "design-system.json": system,
      "config.json": { schemaVersion: 1, mode: "auto", depth: "auto", quality: "premium", manualReview: false },
      "task-state.json": {
        schemaVersion: 1,
        status: "pending",
        nextAction: "Discover design entities",
        ownedPaths: [],
        blockers: [],
      },
    };
    for (const [name, v] of Object.entries(values)) {
      const f = path.join(dir, name);
      if (!fs.existsSync(f)) write(f, v);
    }
    const ig = path.join(dir, ".gitignore");
    if (!fs.existsSync(ig))
      fs.writeFileSync(ig, "evidence/\nbaselines/\n.write.lock\n.write.lock.recovery/\n*.tmp\n", { flag: "wx" });
  });
  print({ initialized: dir });
}
function mutate(fn) {
  return lock(() => {
    if (fs.lstatSync(reg).isSymbolicLink()) throw Error("Refuse symlinked registry");
    const current = read(reg);
    const next = fn(current);
    let impacted;
    for (const entity of next.entities) {
      for (const check of entity.checks) {
        if (check.status !== "verified") continue;
        const old = current.entities.find((e) => e.id === entity.id)?.checks.find((c) => c.id === check.id);
        if (old && JSON.stringify(old) === JSON.stringify(check)) continue;
        impacted ??= new Set(affected(next, changedPaths(changesSince(root, next))).map((hit) => hit.id));
        if (impacted.has(entity.id))
          throw Error("Verified requires a current baseline; run status and checkpoint before revalidation");
        const result = checkEvidence(root, entity, check);
        if (!result.intact) throw Error("Verified requires intact evidence: " + JSON.stringify(result));
      }
    }
    if (next !== current) write(reg, next);
    print(summarize(next));
  });
}
function scan() {
  const excluded = new Set([
    "node_modules",
    ".git",
    ".uiux",
    ".motion",
    "dist",
    "build",
    "coverage",
    ".next",
    "vendor",
    ".venv",
  ]);
  const patterns = {
    visual:
      /\b(grid|flex|font-size|color|border-radius|box-shadow|gradient|backdrop-filter|viewBox|className|TextStyle)\b/i,
    information: /\b(chart|graph|progress|meter|table|svg|dataset|legend)\b/i,
    motion:
      /\b(animation|transition|keyframes|animate|requestAnimationFrame|useSpring|withAnimation|AnimationController)\b/i,
    interaction:
      /\b(onClick|onPointer\w+|onMouse\w+|onKey\w+|onTouch\w+|onDrag\w+|onFocus|onBlur|onChange|onSubmit|addEventListener|tabIndex|GestureDetector)\b|@click|:hover|:focus-visible/i,
  };
  const candidates = [];
  let scanned = 0,
    truncated = false;
  function walk(folder) {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (truncated) return;
      if (excluded.has(entry.name) || entry.name.startsWith(".")) continue;
      const f = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        walk(f);
        continue;
      }
      if (
        !entry.isFile() ||
        !/\.(tsx?|jsx?|mjs|cjs|vue|svelte|css|scss|html|svg|swift|kt|dart|xaml|cs)$/i.test(entry.name) ||
        fs.statSync(f).size > 1024 * 1024
      )
        continue;
      scanned++;
      const lines = fs.readFileSync(f, "utf8").split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const dimensions = Object.entries(patterns)
          .filter(([, rx]) => rx.test(lines[i]))
          .map(([k]) => k);
        if (dimensions.length) {
          if (candidates.length >= 5000) {
            truncated = true;
            break;
          }
          candidates.push({ file: path.relative(root, f).split(path.sep).join("/"), line: i + 1, dimensions });
        }
      }
    }
  }
  walk(root);
  print({
    scanned,
    candidates,
    truncated,
    limitations:
      "Static candidate signals only; inspect routes, actual renders, states, skipped files and missing opportunities.",
  });
}
const hasRegistry = () => fs.existsSync(reg);
const option = (a, name) => {
  const i = a.indexOf(name);
  return i >= 0 ? a[i + 1] : undefined;
};
async function check(a) {
  const json = a.includes("--json");
  const { files, truncated } = listFiles(root);
  const findings = inspectFiles(files.map((file) => ({ file, text: fs.readFileSync(path.join(root, file), "utf8") })));
  const target = option(a, "--render");
  let rendered = null;
  if (target) {
    const widths = (option(a, "--widths") ?? "375,1280")
      .split(",")
      .map(Number)
      .filter((n) => n >= 240 && n <= 3840);
    rendered = await renderInspect({
      root,
      target,
      widths: widths.length ? widths : [375, 1280],
      out: option(a, "--out"),
    });
    findings.push(...rendered.findings);
    findings.sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] || y.count - x.count);
  }
  const registry = hasRegistry() ? read(reg) : null;
  const result = {
    scanned: files.length,
    truncated,
    findings,
    guards: protectedEntities(registry),
    notes: projectNotes(root),
    changes: changesSince(root, registry),
    rendered,
  };
  if (a.includes("--fix")) return fix(a, json, result, files);
  if (json) print(result);
  else console.log(renderCheck(result));
}
function fix(a, json, result, files) {
  const chosen = option(a, "--fix");
  const pick = !chosen || chosen.startsWith("--") || chosen === "all" ? null : chosen.split(",");
  const ids = result.findings
    .map((f, i) => ({ f, n: String(i + 1) }))
    .filter(({ f, n }) => (pick ? pick.includes(n) || pick.includes(f.id) || pick.includes(f.severity) : FIXABLE[f.id]))
    .map(({ f }) => f.id);
  const blocked = new Set([...result.guards.flatMap((g) => g.files), ...(result.changes?.working ?? [])]);
  const texts = files.map((file) => ({ file, text: fs.readFileSync(path.join(root, file), "utf8") }));
  const plan = planFixes(result.findings, texts, blocked, ids);
  const apply = a.includes("--apply");
  if (apply) for (const e of plan.edits) fs.writeFileSync(path.join(root, e.file), e.after);
  if (json)
    return print({
      applied: apply,
      edits: plan.edits.map(({ file, reasons }) => ({ file, reasons })),
      skipped: plan.skipped,
    });
  const out = [];
  if (!plan.edits.length) out.push("No safe automatic fix for the chosen findings.");
  else {
    out.push(apply ? "Applied these fixes:" : "Proposed fixes (preview only; nothing was changed):", "");
    for (const e of plan.edits) out.push(`${e.file}: ${e.reasons.join("; ")}`, previewDiff(e), "");
    if (!apply)
      out.push("To write them, run the same command with --apply. Review the result in a real render afterwards.");
    else out.push("Check the result in a real render, then commit or revert as you see fit.");
  }
  for (const s of plan.skipped) out.push(`Not changed: ${s.id}: ${s.reason}`);
  console.log(out.join("\n"));
}
function status(apply, json) {
  const calculate = () => {
    if (hasRegistry() && fs.lstatSync(reg).isSymbolicLink()) throw Error("Refuse symlinked registry");
    const registry = hasRegistry() ? read(reg) : null;
    const changes = changesSince(root, registry);
    const files = changedPaths(changes);
    const hits = affected(registry, files);
    let stale = false;
    if (apply && hits.length) {
      const next = invalidate(registry, registry.revision, files);
      if (next !== registry) write(reg, next);
      stale = true;
    }
    return { changes, hits, notes: projectNotes(root), stale };
  };
  const result = apply && hasRegistry() ? lock(calculate) : calculate();
  if (json) print(result);
  else console.log(renderStatus(result));
}

function checkpoint(expected) {
  mutate((r) => {
    requireRevision(r, expected);
    const { changes, current } = analyzeChanges(root, r);
    const next = invalidate(r, r.revision, changedPaths(changes));
    return { ...next, revision: r.revision + 1, baseline: current };
  });
}

function templates(query) {
  const catalog = read(asset("assets/templates/catalog.json"));
  const q = query.toLowerCase().trim();
  print({
    templates: catalog.templates
      .filter((t) => !q || [t.id, t.framework, ...t.tags].join(" ").toLowerCase().includes(q))
      .map((t) => ({ ...t, path: asset("assets/templates/" + t.file) })),
  });
}
try {
  const [cmd, ...a] = process.argv.slice(2);
  switch (cmd) {
    case "init":
      init();
      break;
    case "scan":
      scan();
      break;
    case "check":
      await check(a);
      break;
    case "status":
      status(false, a.includes("--json"));
      break;
    case "sync":
      status(true, a.includes("--json"));
      break;
    case "checkpoint":
      checkpoint(Number(a[0]));
      break;
    case "list":
      print(read(reg));
      break;
    case "report": {
      const registry = read(reg);
      const recorded = summarize(registry);
      const integrity = evidenceReport(root, registry);
      print({ ...recorded, integrityComplete: recorded.recordedComplete && integrity.integrityComplete });
      break;
    }
    case "evidence":
      print(evidenceReport(root, read(reg)));
      break;
    case "evidence-record":
      print(recordEvidence(root, read(reg), a[0], a[1], a[2], a[3], a[4]));
      break;
    case "add":
      mutate((r) => addEntity(r, Number(a[0]), read(a[1])));
      break;
    case "append-check":
      mutate((r) => appendCheck(r, Number(a[0]), a[1], read(a[2])));
      break;
    case "patch":
      mutate((r) => patchCheck(r, Number(a[0]), a[1], a[2], read(a[3])));
      break;
    case "scope":
      mutate((r) => setScope(r, Number(a[0]), read(a[1])));
      break;
    case "invalidate":
      mutate((r) => invalidate(r, Number(a[0]), read(a[1])));
      break;
    case "migrate":
      mutate((r) => migrate(r, Number(a[0]), read(path.join(root, ".motion", "registry.json"))));
      break;
    case "templates":
      templates(a.join(" "));
      break;
    default:
      throw Error(
        "Usage: uiux.mjs check [--json] [--render FILE|LOCAL_URL [--widths 375,1280] [--out DIR]] [--fix [--apply]]|status [--json]|sync|checkpoint REV|evidence|evidence-record ENTITY PATH TYPE ENV SCENARIO|init|scan|list|report|templates [query]|add REV FILE|append-check REV ENTITY FILE|patch REV ENTITY CHECK FILE|scope REV FILE|invalidate REV FILE|migrate REV",
      );
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
