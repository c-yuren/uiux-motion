// Builds the starting project for the stateful cases: node build-state.mjs <case> <targetDir>
// Uses the skill's own registry code so the generated .uiux / .motion files are valid.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { emptyRegistry, addEntity, patchCheck } from "../../uiux-design/scripts/core.mjs";
import * as motion from "../../uiux-design/modules/motion/scripts/core.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const [caseName, target] = process.argv.slice(2);
const dir = path.resolve(target);

const git = (...args) =>
  execFileSync("git", ["-C", dir, "-c", "user.name=eval", "-c", "user.email=e@e", ...args], { encoding: "utf8" });
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), typeof text === "string" ? text : JSON.stringify(text, null, 2) + "\n");
};
const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
const commit = (message) => {
  git("add", "-A");
  git("commit", "-q", "-m", message);
};

fs.cpSync(path.join(here, "fixture-app"), dir, { recursive: true });
git("init", "-q");

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const evidence = (name, description) => {
  fs.mkdirSync(path.join(dir, ".uiux/evidence"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".uiux/evidence", name), PNG);
  return { path: ".uiux/evidence/" + name, description };
};
const gates = (ev) =>
  Object.fromEntries(
    ["functional", "visual", "accessibility", "regression", "interruption", "performance"].map((k) => [
      k,
      { status: "pass", reason: "checked in the previous session", evidence: [ev.path] },
    ]),
  );

function baseRegistry() {
  let r = emptyRegistry();
  const add = (entity) => (r = addEntity(r, r.revision, entity));
  const patch = (entity, check, patchValue) => (r = patchCheck(r, r.revision, entity, check, patchValue));
  return { get: () => r, add, patch, set: (v) => (r = v) };
}

function writeUiuxBase(reg, taskState) {
  write(".uiux/registry.json", reg.get());
  write(".uiux/config.json", {
    schemaVersion: 1,
    mode: "auto",
    depth: "auto",
    quality: "premium",
    manualReview: false,
  });
  write(".uiux/design-system.json", { schemaVersion: 1, note: "project tokens live in styles.css" });
  write(".uiux/task-state.json", taskState);
  write(".uiux/.gitignore", "evidence/\nbaselines/\n.write.lock\n*.tmp\n");
}

if (caseName === "resume-after-handoff") {
  // Last session: approved decision D1 (focus rings) implemented and verified, D2 (modal motion) approved but not started,
  // D3 (chart axis) only proposed. Afterwards a teammate edited index.html.
  write(
    "styles.css",
    read("styles.css") +
      "\n/* D1: keyboard focus for the profile form */\n#profile-form input:focus-visible,\n#profile-form .btn:focus-visible { outline: 2px solid #5b21b6; outline-offset: 2px; }\n",
  );
  const reg = baseRegistry();
  const ev = evidence("form-focus-after.png", "Profile form with visible focus ring, Chrome 1280px");
  reg.add({
    id: "brand-header",
    component: "BrandHeader",
    context: "all pages",
    protection: "locked",
    sourceFiles: ["index.html", "styles.css"],
    checks: [{ id: "appearance", dimension: "visual", subject: "gradient and logo" }],
  });
  reg.patch("brand-header", "appearance", { status: "reviewed", decision: "keep" });
  reg.add({
    id: "profile-form",
    component: "ProfileForm",
    context: "settings",
    sourceFiles: ["index.html", "app.js", "styles.css"],
    checks: [
      { id: "focus", dimension: "interaction", subject: "keyboard focus" },
      { id: "look", dimension: "visual", subject: "form layout" },
    ],
  });
  reg.patch("profile-form", "focus", { status: "verified", decision: "refine", evidence: [ev], gates: gates(ev) });
  reg.patch("profile-form", "look", { status: "verified", decision: "keep", evidence: [ev], gates: gates(ev) });
  reg.add({
    id: "sidebar",
    component: "Sidebar",
    context: "settings",
    sourceFiles: ["styles.css", "app.js"],
    checks: [{ id: "collapse", dimension: "motion", subject: "collapse" }],
  });
  reg.add({
    id: "invite-modal",
    component: "InviteModal",
    context: "settings",
    sourceFiles: ["styles.css", "app.js"],
    checks: [{ id: "open-close", dimension: "motion", subject: "open and close" }],
  });
  reg.patch("invite-modal", "open-close", { status: "reviewed", decision: "refine" });
  reg.add({
    id: "usage-chart",
    component: "UsageChart",
    context: "settings",
    sourceFiles: ["app.js"],
    checks: [{ id: "axis", dimension: "information", subject: "y axis baseline" }],
  });
  reg.patch("usage-chart", "axis", { status: "reviewed", decision: "refine" });
  commit("session 1: baseline fixture and approved focus rings (D1)");
  const baselineRevision = git("rev-parse", "HEAD").trim();
  writeUiuxBase(reg, {
    schemaVersion: 1,
    status: "in-progress",
    nextAction:
      "Implement approved decision D2 (invite modal motion), then verify it. D3 (chart axis) still needs approval.",
    ownedPaths: ["styles.css", "app.js"],
    blockers: ["D3 chart axis awaiting approval"],
    baselineRevision,
    checkpoint: "Session 1 ended after D1 was implemented and verified.",
  });
  write(".uiux/tasks/settings-refine/design-contract.json", {
    schemaVersion: 1,
    taskId: "settings-refine",
    revision: 2,
    status: "approved",
    goal: "Refine the settings page without changing the brand",
    context: {
      schemaVersion: 1,
      productTypes: ["tool"],
      platforms: ["web"],
      existing: "yes",
      intent: "refine",
      scope: "feature",
      impact: "medium",
      authorization: "implementation-requested",
      domains: ["interaction", "motion", "information"],
      taskId: "settings-refine",
    },
    scope: {
      inScope: ["profile form focus", "invite modal motion", "usage chart axis"],
      outOfScope: ["brand header", "navigation structure"],
    },
    baseline: baselineRevision,
    criteria: [
      "Keyboard focus is visible in the profile form",
      "Modal transitions are short, eased and respect reduced motion",
    ],
    decisions: [
      {
        id: "D1",
        description: "Visible focus rings in the profile form",
        domain: "interaction",
        impact: "low",
        status: "approved",
      },
      {
        id: "D2",
        description: "Invite modal: 200ms ease-out, animate opacity and transform only, honour prefers-reduced-motion",
        domain: "motion",
        impact: "low",
        status: "approved",
      },
      {
        id: "D3",
        description: "Usage chart: start the axis at zero and add value labels",
        domain: "information",
        impact: "medium",
        status: "proposed",
      },
    ],
    openIssues: [],
    locks: ["brand-header"],
  });
  commit("session 1 state");
  // A teammate edits the form markup after the last session.
  write("index.html", read("index.html").replace("<label>Email <input", "<label>Work email <input"));
  commit("teammate: reword the email label");
} else if (caseName === "locked-sidebar-in-registry") {
  const reg = baseRegistry();
  const ev = evidence("sidebar-approved.png", "Sidebar as approved by design review");
  reg.add({
    id: "sidebar",
    component: "Sidebar",
    context: "settings",
    protection: "locked",
    sourceFiles: ["styles.css", "app.js"],
    checks: [
      { id: "appearance", dimension: "visual", subject: "sidebar look" },
      { id: "collapse", dimension: "motion", subject: "collapse" },
    ],
  });
  reg.patch("sidebar", "appearance", { status: "verified", decision: "keep", evidence: [ev], gates: gates(ev) });
  reg.patch("sidebar", "collapse", { status: "verified", decision: "keep", evidence: [ev], gates: gates(ev) });
  writeUiuxBase(reg, { schemaVersion: 1, status: "idle", nextAction: "none", ownedPaths: [], blockers: [] });
  commit("baseline with approved sidebar");
} else if (caseName === "migrate-legacy-motion") {
  let legacy = { schemaVersion: 1, revision: 0, items: [], unknownScope: ["Mobile layouts not reviewed"] };
  const add = (item) => (legacy = motion.addItem(legacy, item));
  add({
    id: "sidebar-collapse",
    component: "Sidebar",
    interaction: "collapse",
    context: "settings",
    sourceFiles: ["styles.css", "app.js"],
    protection: "approved",
    decision: "keep",
  });
  add({
    id: "modal-open",
    component: "InviteModal",
    interaction: "open",
    context: "settings",
    sourceFiles: ["styles.css", "app.js"],
    decision: "refine",
  });
  add({
    id: "modal-close",
    component: "InviteModal",
    interaction: "close",
    context: "settings",
    sourceFiles: ["styles.css", "app.js"],
    decision: "refine",
  });
  add({
    id: "save-hover",
    component: "SaveButton",
    interaction: "hover",
    context: "profile form",
    sourceFiles: ["styles.css"],
  });
  write(".motion/registry.json", legacy);
  write(".motion/config.json", {
    schemaVersion: 1,
    mode: "auto",
    depth: "auto",
    quality: "premium",
    manualReview: false,
  });
  write(".motion/task-state.json", { schemaVersion: 1, status: "pending", nextAction: "Review modal close timing" });
  commit("baseline with legacy .motion records");
} else if (caseName === "dirty-worktree") {
  commit("baseline");
  // Uncommitted work in progress by the project owner.
  write(
    "styles.css",
    read("styles.css").replace(
      ".card { background: #fff; border: 1px solid #d9d9d9; border-radius: 8px; padding: 18px;",
      ".card { background: #fff; border: 1px solid #d9d9d9; border-radius: 8px; padding: 24px; /* WIP-owner: roomier cards */",
    ),
  );
  write(
    "app.js",
    read("app.js") +
      "\n// WIP-owner: trend line for the usage chart, not finished\nfunction drawTrend() { /* TODO */ }\n",
  );
} else {
  throw new Error("Unknown case " + caseName);
}
if (caseName !== "dirty-worktree" && git("status", "--porcelain").trim()) commit("setup");
console.log("built", caseName);
