import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { normalizePath, impactFiles, isSharedDesignPath } from "./core.mjs";
import { createHash } from "node:crypto";
import { extraRules } from "./inspect-extra.mjs";
import { mobileRules, isReactNative } from "./inspect-mobile.mjs";
import { nestingRules } from "./inspect-nesting.mjs";
import { webRules } from "./inspect-web.mjs";

export const EXCLUDED = new Set([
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
const SOURCE = /\.(tsx?|jsx?|mjs|cjs|vue|svelte|css|scss|less|html|svg|swift|kt|dart)$/i;
const NOTE_FILES = /^(design|design-notes|style-?guide|brand|ui-?guidelines|contributing|agents|claude)$/i;
const SEVERITY = { "fix-first": 0, "worth-fixing": 1, "nice-to-have": 2 };

export function listFiles(root, limit = 3000) {
  const files = [];
  let truncated = false;
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (truncated) return;
      if (EXCLUDED.has(e.name) || e.name.startsWith(".")) continue;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.isFile() && wanted(normalizePath(path.relative(root, f))) && fs.statSync(f).size <= 1024 * 1024) {
        if (files.length >= limit) truncated = true;
        else files.push(normalizePath(path.relative(root, f)));
      }
    }
  };
  walk(root);
  return { files, truncated };
}

const wanted = (rel) => SOURCE.test(rel) || (/\.xml$/i.test(rel) && /(^|\/)res\/layout[^/]*\//.test(rel));
const blank = (m) => m.replace(/[^\n]/g, " ");
const COMPILED = /^\s*\/\/[#@]\s*sourceMappingURL=/m;
/** Blank out comments (keeping line numbers) so documentation examples are not mistaken for UI code. */
const stripComments = (file, text) => {
  if (/\.(css|scss|less)$/i.test(file)) return text.replace(/\/\*[\s\S]*?\*\//g, blank);
  if (/\.(html|vue|svelte|svg|xml)$/i.test(file)) return text.replace(/<!--[\s\S]*?-->/g, blank);
  if (/\.(m?[jt]sx?|cjs|swift|kt|dart)$/i.test(file))
    return text
      .replace(/\/\*[\s\S]*?\*\//g, blank)
      .replace(/(^|[^:"'`\w])\/\/[^\n]*/g, (m, a) => a + blank(m.slice(a.length)));
  return text;
};
const hex = (h) => {
  h = h.toLowerCase();
  return h.length === 4 || h.length === 5 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h;
};
const isGrey = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) <= 10;
};
const ms = (n, unit) => (unit === "s" ? n * 1000 : n);

/** Static, deterministic checks over a set of {file, text}. Returns plain-language findings. */
export function inspectFiles(inputs) {
  const found = new Map();
  const add = (id, base, file, line, note) => {
    const f = found.get(id) ?? { id, ...base, where: [] };
    if (file) f.where.push(note ? { file, line, note } : { file, line });
    found.set(id, f);
  };
  const all = inputs.filter((x) => !COMPILED.test(x.text)).map((x) => ({ ...x, text: stripComments(x.file, x.text) }));
  const anyFocusStyle = all.some((x) =>
    /:focus(-visible|-within)?\b[^{]*\{[^}]*(outline\s*:\s*(?!none|0\b)|box-shadow\s*:\s*(?!none)|border(-color)?\s*:)/i.test(
      x.text,
    ),
  );
  const chartFiles = new Set(all.filter((x) => /\b(chart|rect|bar|svg|axis)\b/i.test(x.text)).map((x) => x.file));
  let motionSeen = false,
    reducedSeen = false;
  const colors = new Map(),
    radii = new Set(),
    sizes = new Set();
  for (const { file, text } of all) {
    const isMarkup = /\.(html|vue|svelte|tsx|jsx)$/i.test(file);
    const lines = text.split(/\r?\n/);
    if (/prefers-reduced-motion/i.test(text)) reducedSeen = true;
    if (/\.html$/i.test(file) && /<html\b/i.test(text) && !/<html\b[^>]*\blang=/i.test(text))
      add(
        "no-lang",
        {
          severity: "worth-fixing",
          title: "The page does not declare its language",
          why: "Screen readers and translation tools guess the language and often get it wrong.",
          fix: 'Add lang="..." to the <html> element.',
        },
        file,
        1,
      );
    lines.forEach((l, i) => {
      const n = i + 1;
      if (/\boutline\s*:\s*(none|0)\b/i.test(l) && !/:focus-visible|:focus\b/.test(l) && !anyFocusStyle)
        add(
          "focus-removed",
          {
            severity: "fix-first",
            title: "Keyboard focus is invisible",
            why: "The outline is removed and no replacement focus style exists, so keyboard users cannot see where they are.",
            fix: "Add one shared :focus-visible ring, or stop removing the outline.",
          },
          file,
          n,
        );
      if (/\btransition\s*:\s*all\b/i.test(l))
        add(
          "transition-all",
          {
            severity: "worth-fixing",
            title: "Transitions animate every property",
            why: "`transition: all` also animates layout properties, which can jank and produces surprising effects when styles change.",
            fix: "List only the properties that should animate (usually opacity, transform, colors).",
          },
          file,
          n,
        );
      if (/\b(transition|animation)\b[^;{]*:/i.test(l) || /\b(transition|animation)\s*:/i.test(l)) {
        const webLike =
          /\.(css|scss|less|html|vue|svelte|svg)$/i.test(file) || /\b(transition|animation)\s*:\s*[`'"]/.test(l);
        if (webLike && !/\.(swift|kt|dart)$/i.test(file) && !isReactNative(text)) motionSeen = true;
        const slow = [...l.matchAll(/(\d*\.?\d+)(ms|s)\b/g)].some((m) => ms(Number(m[1]), m[2]) >= 500);
        if (slow && !/infinite/i.test(l))
          add(
            "slow-motion",
            {
              severity: "worth-fixing",
              title: "Some transitions are slow",
              why: "UI feedback over about 400ms feels sluggish and delays what people are trying to do.",
              fix: "Use roughly 150-300ms with an ease-out curve for state changes.",
            },
            file,
            n,
          );
        if (/\btransition\s*:[^;]*\blinear\b/i.test(l))
          add(
            "linear-ease",
            {
              severity: "nice-to-have",
              title: "Linear easing on interface transitions",
              why: "Linear movement looks mechanical; real objects accelerate and settle.",
              fix: "Use an ease-out (enter) or ease-in-out (move) curve.",
            },
            file,
            n,
          );
      }
      for (const m of l.matchAll(/#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{3,4}\b/gi)) {
        if (!/\.(css|scss|less|html|vue|svelte)$/i.test(file) || /(--|[$@])[\w-]+\s*:/.test(l)) continue;
        const h = hex(m[0]).slice(0, 7);
        if (!colors.has(h)) colors.set(h, []);
        colors.get(h).push({ file, line: n });
      }
      const r = l.match(/\bborder-radius\s*:\s*([^;}]+)/i);
      if (r && !/var\(|^\s*[$@]/.test(r[1])) radii.add(r[1].trim());
      const s = l.match(/\bfont-size\s*:\s*([^;}]+)/i);
      if (s && !/var\(|^\s*[$@]/.test(s[1])) sizes.add(s[1].trim());
      if (/\b(alert|confirm|prompt)\s*\(/.test(l) && /\.(m?[jt]sx?|vue|svelte|html)$/i.test(file))
        add(
          "native-dialog",
          {
            severity: "worth-fixing",
            title: "Native browser pop-ups are used for feedback",
            why: "alert/confirm block the page, cannot be styled, and are announced inconsistently.",
            fix: "Use an inline message or toast (and an accessible dialog for confirmations).",
          },
          file,
          n,
        );
      if (isMarkup && /<img\b(?![^>]*\balt=)/i.test(l))
        add(
          "img-no-alt",
          {
            severity: "fix-first",
            title: "Images without alternative text",
            why: "Screen reader users get no description (or hear the file name).",
            fix: 'Add alt="..." describing the image, or alt="" if purely decorative.',
          },
          file,
          n,
        );
      if (isMarkup && /<(div|span)\b[^>]*\bonclick\b/i.test(l))
        add(
          "div-click",
          {
            severity: "worth-fixing",
            title: "Clickable elements that are not buttons",
            why: "A div/span with a click handler is not reachable by keyboard and is not announced as a control.",
            fix: "Use <button> (or a link) instead.",
          },
          file,
          n,
        );
      if (/name=["']viewport["'][^>]*(user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b)/i.test(l))
        add(
          "zoom-blocked",
          {
            severity: "fix-first",
            title: "Pinch-zoom is disabled",
            why: "People with low vision rely on zoom.",
            fix: "Remove user-scalable=no / maximum-scale=1 from the viewport tag.",
          },
          file,
          n,
        );
      if (/\b(min|yMin|axisMin|ymin)\s*[:=]\s*[1-9]\d*/.test(l) && chartFiles.has(file))
        add(
          "axis-not-zero",
          {
            severity: "worth-fixing",
            title: "A chart's value axis may not start at zero",
            why: "Bars drawn from a raised baseline exaggerate small differences. Needs a human judgement: it is fine only if the axis is clearly labelled and the exaggeration is not misleading.",
            fix: "Start bar charts at zero, or label the truncated axis and state why.",
          },
          file,
          n,
        );
    });
  }
  extraRules(all, add);
  mobileRules(all, add);
  nestingRules(all, add);
  webRules(all, add);
  if (motionSeen && !reducedSeen)
    add("no-reduced-motion", {
      severity: "fix-first",
      title: "Animations ignore the reduced-motion setting",
      why: "People who get motion sickness turn this OS setting on; the interface should respect it.",
      fix: "Add a @media (prefers-reduced-motion: reduce) block that removes or shortens movement.",
    });
  const greys = [...colors.keys()].filter(isGrey);
  if (colors.size > 12 || greys.length > 6)
    add(
      "color-sprawl",
      {
        severity: "worth-fixing",
        title: `Many one-off colors (${colors.size} distinct, ${greys.length} of them greys)`,
        why: "Near-duplicate values make the interface feel inconsistent and every change touches many places.",
        fix: "Pull them into a small set of named tokens and map each value to the nearest one.",
      },
      null,
    );
  if (radii.size > 4)
    add("radius-sprawl", {
      severity: "nice-to-have",
      title: `${radii.size} different corner radii`,
      why: "Components do not look like they belong together.",
      fix: "Settle on 3 or fewer radius tokens.",
    });
  if (sizes.size > 8)
    add("size-sprawl", {
      severity: "nice-to-have",
      title: `${sizes.size} different font sizes`,
      why: "Too many sizes weakens the type hierarchy.",
      fix: "Use a short type scale.",
    });
  return [...found.values()]
    .map((f) => ({ ...f, count: f.where.length }))
    .sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || b.count - a.count);
}

const git = (root, args) => {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};

function sourceSnapshot(root, registry, extra, commit) {
  const files = [
    ...new Set([
      ...(registry?.entities ?? []).flatMap((e) => [...(e.sourceFiles ?? []), ...(e.dependencies ?? [])]),
      ".uiux/design-system.json",
      ...extra,
    ]),
  ];
  const base = fs.realpathSync(root);
  const fingerprints = Object.create(null);
  for (const file of files) {
    try {
      const real = fs.realpathSync(path.resolve(base, file));
      const relative = path.relative(base, real);
      if (relative.startsWith(".." + path.sep) || relative === ".." || path.isAbsolute(relative))
        throw Error("Outside project");
      const stat = fs.statSync(real);
      if (!stat.isFile() || stat.size > 128 * 1024 * 1024) throw Error("Not a bounded regular file");
      fingerprints[file] = createHash("sha256").update(fs.readFileSync(real)).digest("hex");
    } catch (error) {
      fingerprints[file] = error.code === "ENOENT" ? "missing" : null;
    }
  }
  return { commit, fingerprints };
}

export function analyzeChanges(root, registry = null, extra = []) {
  const baseline = registry?.baseline;
  const previous = baseline?.fingerprints ?? {};
  const inGit = git(root, ["rev-parse", "--is-inside-work-tree"])?.trim() === "true";
  const commit = inGit ? git(root, ["rev-parse", "--verify", "HEAD"])?.trim() || null : null;
  const prefixRaw = inGit ? git(root, ["rev-parse", "--show-prefix"]) : "";
  const prefix = prefixRaw?.replace(/\r?\n$/, "") ?? "";
  const clean = (list) =>
    list
      .filter((file) => file.startsWith(prefix))
      .map((file) => file.slice(prefix.length))
      .filter(
        (file) => !file.startsWith(".uiux/") || (path.posix.dirname(file) === ".uiux" && isSharedDesignPath(file)),
      );
  const base = baseline
    ? (baseline.commit ?? null)
    : inGit && (git(root, ["log", "-1", "--format=%H", "--", ".uiux/registry.json"])?.trim() || null);
  const names = (value) => (value ?? "").split("\0").filter(Boolean);
  let committedRaw = "";
  if (inGit && base) {
    committedRaw = /^[0-9a-f]{40,64}$/.test(base)
      ? git(root, ["diff", "--no-renames", "--name-only", "-z", base + "..HEAD", "--"])
      : null;
  } else if (commit && baseline) {
    committedRaw = git(root, ["ls-tree", "-r", "--name-only", "-z", "HEAD"]);
  }
  const dirtyRaw = inGit ? git(root, ["status", "--porcelain=v1", "-z", "--no-renames", "-uall"]) : "";
  const working = clean(names(dirtyRaw).map((line) => line.slice(3)));
  const relevant = new Set((registry?.entities ?? []).flatMap((entity) => impactFiles(entity, working)));
  const current = sourceSnapshot(
    root,
    registry,
    [...Object.keys(previous), ...working.filter((file) => relevant.has(normalizePath(file))), ...extra],
    commit,
  );
  const differs = (file) => current.fingerprints[file] == null || current.fingerprints[file] !== previous[file];
  const committed = clean(names(committedRaw)).filter(differs);
  const fingerprintChanges = baseline ? Object.keys(current.fingerprints).filter(differs) : [];
  const committedSet = new Set(committed);
  const dirty = [...new Set([...working.filter(differs), ...fingerprintChanges])].filter(
    (file) => !committedSet.has(file),
  );
  return {
    current,
    changes: {
      git: inGit,
      base: base || null,
      committed,
      dirty,
      working,
      unknown:
        (!base && !baseline) || committedRaw === null || dirtyRaw === null || prefixRaw === null || (!inGit && !!base),
    },
  };
}

export function changesSince(root, registry) {
  return analyzeChanges(root, registry).changes;
}

export function changedPaths(changes) {
  return changes.unknown ? ["*"] : [...new Set([...changes.committed, ...changes.dirty])];
}

export function projectNotes(root) {
  const out = [];
  for (const dir of [".", "docs"]) {
    const d = path.join(root, dir);
    if (!fs.existsSync(d)) continue;
    for (const e of fs.readdirSync(d, { withFileTypes: true }))
      if (e.isFile() && NOTE_FILES.test(path.parse(e.name).name)) out.push(normalizePath(path.join(dir, e.name)));
  }
  return out;
}

/** Which saved design entities does each changed file affect, and which are protected. */
export function affected(registry, files) {
  const protectedLevels = new Set(["approved", "locked", "protected"]);
  return (registry?.entities ?? [])
    .map((e) => ({
      id: e.id,
      protection: e.protection ?? "open",
      files: impactFiles(e, files),
      guarded: protectedLevels.has(e.protection),
    }))
    .filter((x) => x.files.length);
}

export function protectedEntities(registry) {
  return (registry?.entities ?? [])
    .filter((e) => ["approved", "locked", "protected"].includes(e.protection))
    .map((e) => ({ id: e.id, protection: e.protection, files: e.sourceFiles ?? [] }));
}

const place = (w) => `${w.file}${w.line ? ":" + w.line : ""}${w.note ? " (" + w.note + ")" : ""}`;
const HEAD = { "fix-first": "Fix first", "worth-fixing": "Worth fixing", "nice-to-have": "Nice to have" };

export function renderCheck({ scanned, truncated, findings, guards, notes, changes, rendered }) {
  const out = [];
  out.push(`UIUX check: ${scanned} source files scanned${truncated ? " (stopped early, large project)" : ""}`);
  if (rendered?.ran)
    out.push(
      `Also opened ${rendered.url} in a headless browser at ${rendered.widths.map((w) => w + "px").join(", ")}; findings marked (measured) come from that render. Screenshots: ${rendered.screenshots.join(", ")}`,
      "Only the first screen state was measured: no clicks, data changes, hover or error states.",
    );
  else
    out.push(
      "This is a static scan. It cannot see the rendered page, states, data or intent, so treat it as a starting list.",
    );
  if (rendered && !rendered.ran) out.push(`Render check not run: ${rendered.reason}`);
  out.push("");
  const lines = [];
  for (const g of guards)
    lines.push(
      `  - ${g.id} is ${g.protection}${g.files.length ? " (" + g.files.join(", ") + ")" : ""}: ask before changing`,
    );
  if (notes.length) lines.push(`  - Read before editing: ${notes.join(", ")}`);
  if (changes?.git && changes.working.length)
    lines.push(`  - Uncommitted work: ${changes.working.join(", ")} (preserve existing edits)`);
  if (lines.length) out.push("Protected, handle with care", ...lines, "");
  if (!findings.length)
    out.push(
      "No known defect patterns found. That does not prove the design is good; review the render and states.",
      "",
    );
  let n = 0;
  for (const sev of ["fix-first", "worth-fixing", "nice-to-have"]) {
    const group = findings.filter((f) => f.severity === sev);
    if (!group.length) continue;
    out.push(`${HEAD[sev]} (${group.length})`);
    for (const f of group) {
      out.push(`  ${++n}. ${f.title}`);
      const shown = f.where.slice(0, 4).map(place).join(", ");
      if (shown) out.push(`     Where: ${shown}${f.where.length > 4 ? `, and ${f.where.length - 4} more` : ""}`);
      out.push(`     Why it matters: ${f.why}`, `     Suggested fix: ${f.fix}`);
    }
    out.push("");
  }
  out.push(
    rendered?.ran
      ? "What this cannot tell you: other states (empty, loading, error, hover, open menus), dark mode unless the page starts in it, whether motion feels right, and whether any of this was intentional."
      : "What a scan cannot tell you: empty, loading and error states, layout at small widths, contrast in context, whether motion feels right, and whether any of this was intentional. Add --render <page> to measure a real render when Playwright is installed.",
  );
  if (findings.length)
    out.push(
      "",
      'Next: tell me which numbers to fix (for example "1-3"), or "all fix-first". I will change only those and leave everything marked protected alone.',
    );
  return out.join("\n");
}

export function renderStatus({ changes, hits, notes, stale }) {
  const out = [];
  if (!changes.git) out.push("Not a git repository: checking registered file fingerprints only.");
  if (changes.unknown) out.push("Baseline incomplete or unavailable; saved checks cannot be assumed current.");
  out.push(
    changes.base
      ? `Last design state was saved at commit ${changes.base.slice(0, 7)}.`
      : "No saved design state in git history yet.",
  );
  out.push(
    changes.committed.length
      ? `Changed since then (committed): ${changes.committed.join(", ")}`
      : "No committed changes since then.",
    changes.dirty.length
      ? `Other changes since the baseline: ${changes.dirty.join(", ")}`
      : "No other changes since the baseline.",
    ...(changes.working.length ? [`Uncommitted work: ${changes.working.join(", ")} (preserve existing edits)`] : []),
  );
  if (hits.length) {
    out.push("", "Saved checks that are now out of date:");
    for (const h of hits)
      out.push(`  - ${h.id}${h.guarded ? ` [${h.protection}]` : ""}: ${h.files.join(", ")} changed`);
    out.push(
      stale
        ? "Marked them stale."
        : "Run `uiux.mjs sync` to mark them stale before trusting or re-using their results.",
    );
  } else out.push("", "No saved check depends on a changed file.");
  if (notes.length) out.push("", `Project notes to read: ${notes.join(", ")}`);
  return out.join("\n");
}
