import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { prompts } from "../../evals/ordinary-prompts.mjs";
import { activationInput, classifiedContext } from "../../evals/ordinary-routes.mjs";
import { route } from "../scripts/context-core.mjs";
import { planActivation, resolvePreferences } from "../scripts/activation-core.mjs";

const read = (file) => fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
const cases = JSON.parse(read("tests/fixtures/ordinary-requests.json"));
const settings = resolvePreferences();

test("blind evaluation exposes only the original question and its evidence", () => {
  const inputs = prompts();
  assert.equal(inputs.length, cases.length);
  for (const [i, { query, evidence }] of inputs.entries()) {
    assert.deepEqual(inputs[i], { query: cases[i].query, evidence: cases[i].evidence });
    assert.doesNotMatch(query, /skill|uiux|美感|動效/i);
    assert.doesNotMatch(evidence, /skill|uiux|美感|動效/i);
  }
});

// Editorial checks on these fixtures only. Each row checks the task, supporting facts and expected response.
const signup = /課程.*報名|報名.*課程/;
const signupPage = /報名.*(?:頁|入口|表單)|(?:頁|入口|表單).*報名|讓.*可以報名/;
const cues = {
  public: [signup, /公開.*手機.*場次.*名額/, /日期.*名額.*額滿.*保留.*白填/],
  staff: [signup, /內勤.*桌面.*鍵盤.*連續/, /保留場次.*鍵盤.*名冊.*減少重查/],
  detail: [/課程.*介紹/, /公開.*手機.*比較/, /比較.*成果.*時間.*再報名/],
  orders: [/新增.*訂單.*明細/, /無截圖.*元件.*出貨.*重試/, /沿用.*狀態.*失敗.*重試.*其他訂單/],
  refine: [/頁面.*好用/, /借書台.*逾期.*表格.*逐列/, /保留.*樣式.*逾期.*書目.*減少/],
  redesign: [/重新設計.*續借.*鍵盤/, /館員.*到期日.*多筆/, /日期.*清單.*比對.*保留續借.*鍵盤.*待確認/],
  unknown: [/規劃.*失物/, /沒有.*畫面.*元件.*平台/, /假設.*品項.*時間.*查找.*未知/],
  gap: [/只改.*間距/, /網頁.*間距變數/, /沿用.*變數.*長標題.*不改/],
  readonly: [/續借.*只說明.*別改檔/, /甲.*每列.*按鈕.*乙.*選單/, /甲.*發現.*乙.*空間.*未觀察.*僅回報/],
  backend: [/資料庫.*畫面不變/, /查詢.*索引.*不變/, /沒有介面影響.*略過/],
  off: [/表單.*停用/, /表單.*欄位/, /介面需求.*尊重停用/],
  "event-signup": [signupPage, /活動官網.*手機.*日期.*地點.*場次.*名額/, /日期.*地點.*場次.*個資.*額滿.*保留.*手機/],
  "internal-signup": [
    signupPage,
    /內部系統.*桌面.*鍵盤.*連續.*重複.*失敗/,
    /保留場次.*失敗.*保留欄位.*出錯處.*重試.*鍵盤/,
  ],
  "signup-job": [/報名.*排程.*前台.*照舊/, /背景工作.*輸出欄位.*流程.*不變/, /只改排程.*時區.*不進行介面/],
};

function checkExample(c) {
  const [task, facts, response] = cues[c.id];
  assert.ok(c.evidence && c.decision);
  assert.match(c.query, task, c.id + " query");
  assert.match(c.evidence, facts, c.id + " evidence");
  assert.match(c.decision, response, c.id + " decision");
  if (c.should_trigger) assert.doesNotMatch(c.query, /資料庫.*畫面不變|停用.*設計輔助/);
}

test("the original requests, evidence and decision rationales remain aligned independently of routing", () => {
  for (const c of cases) {
    checkExample(c);
    if (c.should_trigger) {
      const query = "只修資料庫查詢排程，畫面不變";
      assert.throws(() => checkExample({ ...c, query }), /query/);
    }
    const other = cases.find((item) => item.id !== c.id);
    assert.throws(() => checkExample({ ...c, evidence: other.evidence }), /evidence/);
    assert.throws(() => checkExample({ ...c, decision: other.decision }), /decision/);
  }
  checkExample({ ...cases.find((c) => c.id === "public"), query: "想加個線上報名課程的表單" });
  const job = cases.find((c) => c.id === "signup-job");
  for (const id of ["event-signup", "internal-signup"]) {
    const c = cases.find((item) => item.id === id);
    checkExample({ ...c, query: "想在這裡讓使用者可以報名" });
    assert.throws(() => checkExample({ ...c, query: job.query }), /query/);
  }
});

// Hand-labelled context is the input. These checks cannot measure a host's interpretation of the query.
function plan(c) {
  return route(classifiedContext(c));
}

test("ordinary requests exercise structured activation and scope after manual classification", () => {
  const ids = cases.map((c) => c.id);
  const expected = [
    "public",
    "staff",
    "detail",
    "orders",
    "refine",
    "redesign",
    "unknown",
    "gap",
    "readonly",
    "event-signup",
    "internal-signup",
  ];
  for (const id of [...expected, "backend", "off", "signup-job"]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of cases) {
    assert.equal(c.should_trigger, expected.includes(c.id), c.id);
    const activation = planActivation(activationInput(c), settings);
    assert.equal(activation.level > 0, c.should_trigger, c.id);
    if (!c.should_trigger) {
      assert.deepEqual(activation.readPlan, []);
      continue;
    }
    const result = plan(c);
    const paths = result.readPlan;
    for (const file of paths) assert.ok(read(file).length, file);
    if (c.id !== "gap") {
      if (c.product) assert.ok(paths.includes("profiles/products/" + c.product + ".md"));
      if (c.platform) assert.ok(paths.includes("profiles/platforms/" + c.platform + ".md"));
      assert.ok(paths.includes("profiles/context-selection.md"));
    }
    const folder = c.intent === "audit" ? "shared" : "existing";
    const workflow = c.intent === "create" ? "creation/guide" : folder + "/" + c.intent;
    assert.ok(paths.includes("workflows/" + workflow + ".md"));
    const remaining = route({ ...result.context, loadedPaths: activation.readPlan }).readPlan;
    const unloaded = paths.filter((file) => !activation.readPlan.includes(file));
    assert.deepEqual(remaining, unloaded);
    if (c.id === "unknown") {
      assert.ok(!paths.some((file) => /^profiles\/(products|platforms)\//.test(file)));
      assert.equal(result.productionEligible, false);
    }
    if (c.id === "gap") {
      assert.equal(result.context.existing, "yes");
      assert.equal(result.stage, "produce");
      assert.equal(result.productionEligible, true);
      assert.deepEqual(result.domains, ["visual"]);
      assert.equal(result.depth, "quick");
      assert.equal(result.contractRequired, false);
      assert.ok(!paths.some((file) => /profiles\/|operations|aesthetics|redesign|motion/.test(file)));
      const files = [...new Set([...activation.readPlan, ...remaining])];
      assert.deepEqual(files, [
        "SKILL.md",
        "core/activation.md",
        "core/routing.md",
        "workflows/existing/guide.md",
        "workflows/existing/adjust.md",
        "workflows/produce/guide.md",
        "modules/visual/guide.md",
        "core/quality.md",
      ]);
      const bytes = files.reduce((total, file) => total + Buffer.byteLength(read(file).replaceAll("\r\n", "\n")), 0);
      assert.ok(bytes <= 29_674, `spacing path grew beyond the pre-change baseline: ${bytes} bytes`);
    }
    if (c.id === "readonly") {
      assert.equal(result.context.intent, "audit");
      assert.equal(result.context.authorization, "read-only");
      assert.equal(result.context.stage, "auto");
      assert.equal(result.stage, "design");
      assert.equal(result.productionRequested, false);
      assert.equal(result.productionEligible, false);
      assert.ok(!paths.includes("workflows/produce/guide.md"));
    }
    if (c.id === "redesign") {
      assert.ok(paths.includes("modules/aesthetics/guide.md"));
      assert.ok(result.contractRequired && result.requiresReview && !result.productionEligible);
    }
    if (c.id === "refine") assert.ok(paths.includes("workflows/existing/refine.md"));
  }
});

test("the spacing evaluation can supply an unconfirmed target without changing the blind prompt", () => {
  const spacing = cases.find((c) => c.id === "gap");
  const activation = planActivation(activationInput(spacing), settings);
  assert.equal(activation.level, 2);
  const context = classifiedContext({ ...spacing, existing: "unknown" });
  assert.equal(context.existing, "unknown");
  const result = route({ ...context, stage: "produce", loadedPaths: activation.readPlan });
  assert.equal(result.stage, "design");
  assert.equal(result.productionEligible, false);
  assert.ok(result.readPlan.includes("profiles/context-selection.md"));
  assert.ok(!result.readPlan.includes("workflows/produce/guide.md"));
});

test("audit still blocks a conflicting implementation request and production stage", () => {
  const { context } = plan(cases.find((c) => c.id === "readonly"));
  const conflict = route({ ...context, authorization: "implementation-requested", stage: "both" });
  assert.equal(conflict.stage, "design");
  assert.equal(conflict.productionEligible, false);
  assert.ok(!conflict.readPlan.includes("workflows/produce/guide.md"));
  assert.ok(conflict.warnings.some((warning) => warning.includes("Read-only")));
});

test("matched examples connect different goals to different choices, reasons and failure checks", () => {
  const profiles = read("profiles/context-selection.md");
  const find = (id) => cases.find((c) => c.id === id);
  assert.equal(find("public").query, find("staff").query);
  assert.notDeepEqual(plan(find("public")).domains, plan(find("staff")).domains);
  assert.equal(find("public").product, find("detail").product);
  assert.equal(find("public").platform, find("detail").platform);
  const examples = [
    ["public", /Public course signup/, /date and seats.*avoid wasted entry/, /preserves typed details/],
    ["staff", /Staff course signup/, /keyboard-driven roster.*reduce repeated lookup/, /two enrollments/],
    ["detail", /course detail/, /outcomes and schedule.*compare/, /narrow width/],
    ["orders", /order detail/, /Reuse the status.*failed shipment.*target/, /leaves other rows intact/],
  ];
  for (const [id, cue, reason, check] of examples) {
    const row = profiles.split("\n").find((line) => cue.test(line));
    const [, , choice, acceptance] = row.split("|");
    assert.match(choice, reason, id);
    assert.match(acceptance, check, id);
    assert.ok(plan(find(id)).domains.includes("interaction"));
  }
});

test("the same signup request follows the project and input evidence", () => {
  const [event, office] = ["event-signup", "internal-signup"].map((id) => cases.find((c) => c.id === id));
  assert.equal(event.query, office.query);
  const onSite = plan(event);
  const atDesk = plan(office);
  assert.deepEqual(onSite.context.inputs, ["touch"]);
  assert.deepEqual(atDesk.context.inputs, ["keyboard"]);
  assert.ok(onSite.readPlan.includes("modules/information/guide.md"));
  assert.deepEqual(atDesk.domains, ["interaction"]);
  for (const result of [onSite, atDesk]) {
    assert.equal(result.context.intent, "extend");
    assert.ok(result.readPlan.includes("profiles/contexts/usage.md"));
    assert.ok(result.readPlan.includes("workflows/existing/extend.md"));
    assert.ok(result.readPlan.includes("modules/interaction/guide.md"));
    assert.ok(!result.readPlan.some((file) => /creation\/|redesign|modules\/motion/.test(file)));
  }
});
