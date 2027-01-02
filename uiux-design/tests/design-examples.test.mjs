import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (file) => fs.readFileSync(new URL("../modules/" + file + ".md", import.meta.url), "utf8");
const palette = read("visual/color-roles");
const dashboard = read("information/dashboard-redesign");
const loading = read("motion/references/loading");
const feedback = read("interaction/feedback-patterns");
const surfaces = read("visual/surfaces");

function cells(text, key) {
  const rows = text.split("\n").filter((line) => line.startsWith("| " + key + " |"));
  assert.equal(rows.length, 1, key);
  const columns = rows[0].split("|").slice(2, -1);
  return columns.map((cell) => cell.trim());
}

function luminance(hex) {
  const channels = hex.slice(1).match(/../g);
  const [r, g, b] = channels.map((pair) => {
    const v = parseInt(pair, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function checkColors(text) {
  const pairs = [
    ["Comparison mark", "Base", 3],
    ["Accent", "Base", 3],
    ["Secondary text", "Base", 4.5],
    ["Rail text", "Structure", 4.5],
    ["Button text", "Accent", 4.5],
  ];
  assert.doesNotMatch(cells(text, "Structure")[2], /bars?|marks?|text/i);
  assert.match(text, /separate bars with base-colored gaps/i);
  for (const [role, background, minimum] of pairs) {
    const [light, dark, usage] = cells(text, role);
    assert.ok(usage.endsWith("on " + background.toLowerCase()), role);
    const ratios = [light, dark].map((value, theme) => {
      const fg = value.match(/#[\da-f]{6}/i)[0];
      const bg = cells(text, background)[theme].match(/#[\da-f]{6}/i)[0];
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= minimum, role + " " + fg + " on " + bg);
      return ratio.toFixed(2);
    });
    assert.ok(text.includes(ratios.join(" / ")), role + " documented ratios");
  }
}

test("compute both themes from the documented tokens and reject low contrast substitutions", () => {
  checkColors(palette);
  assert.ok(contrast("#2E3A4D", "#12161F") < 3);
  assert.throws(() => checkColors(palette.replace("#8496B0", "#2E3A4D")), /Comparison mark/);
  assert.throws(() => checkColors(palette.replace("#596172", "#647189")), /Secondary text/);
  assert.throws(() => checkColors(palette.replace(/#12161F(?=` \| Start)/, "#FFFFFF")), /Button text/);
});

function checkDashboard(text) {
  const example = text.split("## Worked example")[1].split("Counter-example")[0];
  assert.equal(example.match(/\b14\b/g)?.length, 1);
  assert.match(example, /Overdue returns: 14.*previous week's 9/);
  assert.match(example, /Refund in the existing action area.*eligibility, selection and confirmation/);
  assert.match(example, /daily bar chart.*Returns/s);
  assert.match(example, /zero-based bars.*units/);
  assert.doesNotMatch(example, /line chart|what the line is|stale data shows "no data"/i);
  assert.match(cells(text, "No silent repeats")[0], /per filter, period and unit/);
}

test("the returns example preserves actions, comparison and a single filtered count", () => {
  checkDashboard(dashboard);
  const duplicate = dashboard.replace("Overdue returns by owner", "Overdue, 14");
  assert.throws(() => checkDashboard(duplicate));
  assert.throws(() => checkDashboard(dashboard.replace("daily bar chart", "line chart")));
  assert.throws(() => checkDashboard(dashboard.replace("Keep Refund", "Remove it")));
});

// Check related claims together anywhere in the guide, including notes after the acceptance table.
function rejectClaim(text, reason, ...parts) {
  for (const sentence of text.split(/[.!?。|\n]|, or /)) {
    if (/\b(?:never|not|cannot|don't)\b/i.test(sentence)) continue;
    if (parts.every((part) => part.test(sentence))) assert.fail(reason + ": " + sentence.trim());
  }
}

function checkHold(text) {
  assert.doesNotMatch(text, /click opens an undo|ask or allow undo|click (?:also )?deletes/i);
  rejectClaim(
    text,
    "delete before confirmation",
    /\b(?:short|quick|brief|normal|ordinary|single)[ -](?:tap|press|click)\b/i,
    /\b(?:deletes?|removes?|erases?)\b(?!\s+(?:button|opens?))/i,
    /immediate|instant|right away|at once|first|then (?:ask|confirm)|before confirm/i,
  );
  assert.match(text, /ignore late timers and every click.*synthetic clicks/i);
  assert.match(text, /Enter or Space.*opens a dialog.*Only explicit Confirm/);
  assert.match(text, /one atomic commit guard before dispatch/);
  const cases = text.split("## Acceptance")[1].split("\n");
  const outcomes = cases.filter((line) => /synthetic click|Review deletion/.test(line));
  assert.equal(outcomes.length, 4);
  for (const line of outcomes) {
    const [, events, result] = line.split("|");
    const commits = /Completed hold|Confirm twice/.test(events);
    assert.match(result, commits ? /Exactly one delete/ : /Zero deletes/);
  }
}

test("synthetic click and dialog cancellation never authorize deletion", () => {
  checkHold(feedback);
  assert.throws(() => checkHold(feedback + "\nA normal click opens an undo toast."));
  assert.throws(() => checkHold(feedback.replace("Zero deletes", "Exactly one delete")));
  assert.throws(() => checkHold(feedback.replace("Completed hold", "Cancelled hold")));
});

function checkWaiting(text, operations) {
  const [show, , avoid] = cells(text, "Finishes almost instantly");
  assert.match(show, /delay only the indicator.*deliver the result immediately/i);
  assert.match(avoid, /minimum dwell/);
  const [unknown, , misleading] = cells(text, "Unknown duration, short to medium");
  assert.match(unknown, /^Indeterminate.*text label/);
  assert.doesNotMatch(unknown, /%|percentage|count ring|hourglass/i);
  assert.match(misleading, /count or fill/);
  assert.match(cells(text, "Some items failed in a multi-file upload")[0], /retry for the failed ones only/);
  assert.match(cells(text, "Indicator boundary")[0], /before, at and just after.*no minimum dwell/);
  assert.match(cells(operations, "Button to progress")[0], /pending guard/);
  assert.doesNotMatch(text + operations, /hold it long enough|minimum (?:display|stay)|button disabled for/i);
  rejectClaim(
    text + "\n" + operations,
    "loader after settlement",
    /loader|spinner|indicator|loading animation/i,
    /keep|leave|remain|stay|show|visible|display|hold|wait|continue/i,
    /\b(?:after|once|when|even if)\b.*(?:ready|available|arriv|settle|finish|complete|resolv)/i,
    /\b[1-9]\d*\s*(?:ms|milliseconds?)\b/i,
  );
  assert.match(text, /focusable button.*aria-disabled="true".*role="status"/);
  assert.match(text, /pointer, keyboard, form and programmatic.*before dispatch.*Only the active request/);
  assert.match(text, /native disabled.*move focus.*before disabling.*separate live status/);
}

test("settlement has no dwell and both button guides agree on focus and reentry", () => {
  checkWaiting(loading, feedback);
  assert.throws(() => checkWaiting(loading + "\nHold it long enough not to flash.", feedback));
  assert.throws(() => checkWaiting(loading, feedback + "\nButton disabled for that request."));
  assert.throws(() => checkWaiting(loading.replace("programmatic", "mouse"), feedback));
  assert.throws(() => checkWaiting(loading.replace("text label", "text label and 75%"), feedback));
  assert.throws(() => checkWaiting(loading.replace("retry for the failed ones only", "retry all"), feedback));
});

function checkSurfaces(text) {
  const overlay = text.split("## Overlays")[1].split("## Fallbacks")[0];
  assert.match(overlay, /narrow screens.*wrap long labels first/i);
  assert.match(overlay, /truncation.*visible.*full text.*keyboard.*Enter or Space.*touch.*tap/i);
  assert.match(overlay, /never rely on .*title.*or hover alone/i);
  assert.match(cells(text, "Overlay survives edges")[0], /longest label.*full text by keyboard and touch/);
  const flip = cells(text, "Flip with reduced motion")[0];
  assert.match(flip, /keyboard.*Same information and actions.*stable focus.*no rotation or hidden tab stops/);
  assert.match(text, /remove the hidden face from tab order and the accessibility tree/);
  rejectClaim(
    text,
    "hidden face in focus order",
    /hidden (?:card )?(?:face|side)|invisible (?:face|side)/i,
    /\b(?:remains?|stays?|still|keep|leave|allow|can|may|should|is|are)\b.*(?:tab\b|tabbable|focus)|\btab\b.*reach/i,
  );
}

test("the nine-link mobile example and flip fallback preserve access", () => {
  const phone = cells(read("interaction/navigation-patterns"), "Narrow phone, nine destinations")[0];
  assert.match(phone, /overlay with all nine.*three frequent links and More.*other six/);
  assert.match(phone, /Never put nine in one row.*touch and keyboard.*focus/);
  checkSurfaces(surfaces);
  assert.throws(() => checkSurfaces(surfaces.replace("and touch (tap)", "on hover")));
  assert.throws(() => checkSurfaces(surfaces.replace("wrap long labels first", "truncate long labels")));
});

test("a conflicting paragraph cannot override the operation, timing or focus rules", () => {
  const press = "A short tap removes the files immediately and asks for confirmation afterwards.";
  const dwell = "Once the data is ready, keep the loader visible for another 700ms.";
  const hidden = "The hidden face remains reachable with Tab.";
  assert.throws(() => checkHold(feedback + "\n\n" + press), /delete before confirmation/);
  assert.throws(() => checkWaiting(loading + "\n\n" + dwell, feedback), /loader after settlement/);
  assert.throws(() => checkSurfaces(surfaces + "\n\n" + hidden), /hidden face in focus order/);
  checkHold(feedback + "\n\nA short tap must not delete immediately. Open the confirmation dialog.");
  checkHold(feedback + "\n\nA short tap on the Delete button immediately opens a dialog.");
  checkWaiting(loading + "\n\nDelay the spinner by 700ms. Show data once ready.", feedback);
  checkSurfaces(surfaces + "\n\nThe hidden face must never stay in the Tab order.");
});
