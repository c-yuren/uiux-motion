# R5 主機版本與專案路由比較

## 可觀察的版本

| 來源 | 看見的證據 | 驗證範圍 |
| --- | --- | --- |
| Nexora 主機目錄 | 本次交付附的描述以 `Use for front-end and visual design work on user-facing products` 開頭。875 字元、875 個 UTF-8 位元組。SHA-256 為 `6a90d2042e1c140ac5f06ec189d6f376d46bfb74a0579b7f8f496cf09aabc523`。 | 僅能確認目錄文字。安裝來源、載入位置、版本號、同名副本數及實際選用均未驗證。 |
| 專案副本 | `package.json` 及專案變更紀錄為 1.5.0。`SKILL.md` 的描述以 `Use when building, adding, improving, redesigning or reviewing user-facing pages` 開頭。662 字元、720 個 UTF-8 位元組。SHA-256 為 `1c77c83487f75b60e557a1b19a2ca6ad97a6fb7bfedf024d4d8ead91bd76a535`。 | 已直接讀取工作區檔案。前後描述相同，主機目錄和專案描述不同。專案內容可在這個工作階段明確讀取，自動探索到專案副本的能力仍未驗證。 |

主機目錄著重前端與視覺工作的種類。專案描述也明列新增頁面、元件與流程等一般功能需求，以及明確停用。兩者都涵蓋資訊層級、互動與純後端排除。用 UTF-8 文字的 SHA-256 識別描述即可比對，仍需解析到的檔案路徑與內容才能確認主機使用哪份。

## 修改前定位與本次調整

| 修改前可重現的問題 | 本次調整 |
| --- | --- |
| 原入口第 13、14、34、35 行重述啟用、證據及寫入限制。`core/activation.md`、`core/routing.md`、`core/operations.md` 又各自定義部分權限。 | 入口保留三個動作。以啟用文件決定介入和權限，情境文件蒐集證據，路由文件選擇流程及模組。 |
| 原情境選擇第 16 行同時列出模組與唯讀權限，與入口及路由重複。原路由的綜合分流把概念、實作授權和個別指南都列在同一段。 | 情境指引聚焦專案、頁面目的、主要操作、平台、輸入及既有視覺，補上無畫面時查相鄰元件、tokens 與設計規範，以及記錄未知。模組索引留在路由，判準由對應指南提供。 |
| 原入口及 Adjust 明訂間距的小修範圍，但 `activation-core.mjs` 的 L2 路徑預先帶通用文件，`context-core.mjs` 的 quick 路徑仍排入情境、產品、平台、輸入和營運文件。 | 啟用計畫只列入口、啟用文件和明確指定的模組。L4 另含稽核門檻。已確認既有目標、明確授權、低影響且符合 quick/Produce 條件的局部修正讀路由、既有工作、對應流程、Produce 和品質檢查。結構化輸入若明列模組，仍會帶上該指南。 |
| 原稽核允許在範圍內寫登錄或證據，單純回饋需要明確判斷能否留檔。 | 明確要求唯讀或只要意見時直接在回覆交付。需要檔案形式的稽核證據時，依啟用文件核對授權。 |

入口從 37 行、5,419 位元組縮至 R5 初版的 15 行、2,273 位元組。小修資格補正後為 15 行、2,402 位元組。入口完整檔案以 LF 正規化再做 SHA-256，R5 前為 `914f0375040637eb9099e40cc67f5a90ae03bddd75a33cde6d1fb01336330895`，R5 初版為 `88026cabda5e7dd0f2e43f54661affc662c48d2cf557c6c3a496e219da0f42a1`，補正後為 `12a0dbf3489c1378504a4e97e0edb7647836de224210eedd5fcd92bb9331e0bc`。版本號與描述維持原樣，便於後續固定探索條件比較指引。

## 共用案例與量測方法

原有 11 組保留，另加入兩組「幫我加一個報名頁」及一組報名排程反例。首次唯讀量測時，三組新增案例以記憶體資料送進舊版路由。前後每組的預填分類相同。只含問句和背景的 14 組陣列以 UTF-8 `JSON.stringify` 再做 SHA-256，前後均為 `9ae1b4087ef63bd483710d9b74fb07cc4c3c39fb53542edb0651356a595f9e86`。

- `node evals/ordinary-prompts.mjs` 為盲測輸入。只送出一組的 `query` 和 `evidence`，評分人員另外持有案例檔與評分規則。[盲測流程](README.md#blind-host-review)
- `node evals/ordinary-routes.mjs` 比較手填相關性、範圍與情境所得的路徑。可加上已保存的修改前 `uiux-design/` 目錄重新產生舊版數字，案例一律取目前專案。下方保留舊版路徑與位元組，方便核算。
- 對一次任務合併兩支路由腳本的建議讀取檔案，同一相對路徑只計一次。以 LF 正規化換行後用 `Buffer.byteLength(text, "utf8")` 加總。排除主機目錄、案例、腳本、工具輸出、實際專案素材和後續自行跟讀的連結。總量是文件估算，實際讀取、模型內容長度和設計品質仍需觀察。

### 相同預填分類的前後結果

| 案例 | 等級 / 階段 | 文件數（R5 前 → R5 初版 → 補正後） | UTF-8 位元組（R5 前 → R5 初版 → 補正後） |
| --- | --- | ---: | ---: |
| `public` 公開課程報名 | L3 / both | 15 → 15 → 15 | 32,639 → 29,059 → 29,973 |
| `staff` 內勤課程報名 | L3 / both | 15 → 15 → 15 | 32,188 → 28,608 → 29,522 |
| `detail` 課程介紹 | L3 / both | 15 → 15 → 15 | 33,830 → 30,263 → 31,177 |
| `orders` 無畫面的訂單明細 | L3 / both | 15 → 15 → 15 | 33,815 → 30,248 → 31,162 |
| `refine` 借書台局部改善 | L3 / both | 16 → 16 → 16 | 35,371 → 31,804 → 32,718 |
| `redesign` 借書台重設計 | L3 / both，待確認 | 17 → 17 → 17 | 41,856 → 38,289 → 39,203 |
| `unknown` 無平台線索的頁面規劃 | L3 / design | 13 → 13 → 13 | 31,383 → 27,803 → 28,717 |
| `gap` 指定標題間距 | L2 / produce | 12 → 7 → 8 | 29,674 → 15,325 → 20,374 |
| `readonly` 唯讀續借入口比較 | L3 / design | 15 → 15 → 15 | 34,515 → 30,789 → 31,703 |
| `backend` 訂單資料庫索引 | L0 / — | 0 → 0 → 0 | 0 |
| `off` 明確停用 | L0 / — | 0 → 0 → 0 | 0 |
| `event-signup` 活動官網報名 | L3 / both | 15 → 16 → 16 | 34,003 → 31,317 → 32,231 |
| `internal-signup` 內部作業台報名 | L3 / both | 13 → 14 → 14 | 29,594 → 26,908 → 27,822 |
| `signup-job` 報名匯整排程 | L0 / — | 0 → 0 → 0 | 0 |

11 組路由等級為 L2 或 L3，3 組為 L0。數字反映手填輸入下的決策。前後真實選用、漏觸、誤觸、所讀文件及回答都未驗證。舊資料維持既有分類，有些語句提到操作線索但原分類未填輸入方式。新配對明列觸控和鍵盤，因此保留 input 指南。新配對各加一份啟用文件，合計位元組仍下降。

指定間距的文字指引若未另外選視覺模組，各版都計入口、既有工作、Adjust、Produce 和品質。R5 起再計啟用文件，本次補正加上入口要求查閱的 `core/routing.md`（4,567 位元組）。文字路徑為 12,656 → 12,553 → 17,602 位元組。表中的結構化間距案例還計入原先明選的 Visual（2,772 位元組）。原有評測的固定組合已重算，入口加既有工作及 Adjust 為 8,969 → 5,847 → 6,090，入口加 Create 及 Design 為 7,624 → 4,478 → 4,607。

### 未確認小修目標的回歸

直接呼叫 `route`，兩種意圖皆固定 `schemaVersion: 1`、`scope: "local"`、`impact: "low"`、`authorization: "implementation-requested"`。逐一傳入表中的目標狀態及 `auto`、`produce`、`both`，共 24 組。這項查核直接傳入結構化輸入，保留原 14 組盲測與預填比較。

| 目標狀態 | R5 初版 | 補正後 |
| --- | --- | --- |
| `unknown` 或省略 | auto 和 produce 走 Produce 捷徑，both 仍可實作 | 三種要求均回 Design，加入情境查核且實作資格為 false |
| `no` | 依既有工作契約拒絕 | 同初版 |
| `yes` | auto 和 produce 走 Produce 捷徑，both 維持兩階段 | 保留捷徑與兩階段選擇。兩條路徑均列 `core/routing.md` |

目標未知時先查可見的路由、元件及專案資料。查到證據後可重新分流，只有影響結果的歧義仍未釐清才詢問。針對原 14 組預填重跑，分類、階段、實作資格與盲測輸入雜湊均一致。間距捷徑多讀路由文件，其餘案例的文件清單和 R5 初版相同。

在 `uiux-motion-main` 的 PowerShell 執行下列指令。第一輪依已知差異在記憶體還原 R5 初版的 `context-core.mjs`，匯入其 `route`。第二輪直接匯入工作區版本。兩輪各輸出 24 筆，列出階段、實作資格、路由與情境文件是否入列，以及建議讀取的文件數。還原只用於本段路由重現，歷史文件位元組沿用已保存的基準。

```powershell
$matrix = @'
import { readFileSync } from "node:fs";

const modulePath = new URL("./uiux-design/scripts/context-core.mjs", import.meta.url);
let source = readFileSync(modulePath, "utf8").replaceAll("\r\n", "\n");
let routeModule = modulePath.href;
if (process.argv[2] === "r5") {
  const restore = (current, initial) => {
    if (!source.includes(current)) throw Error("Cannot restore R5: " + current);
    source = source.replace(current, initial);
  };
  restore(
    '  const isFix = ["adjust", "repair"].includes(c.intent);\n' +
      '  const isSmall = isFix && c.scope === "local" && c.impact === "low";',
    '  const isSmall = c.scope === "local" && ["adjust", "repair"].includes(c.intent) && c.impact === "low";',
  );
  restore(
    '  } else if (isFix && c.existing !== "yes") {\n' +
      '    stage = "design";\n' +
      '    warnings.push("Inspect the project and confirm the existing target before production");\n',
    "",
  );
  restore('isSmall && c.existing === "yes" && stage', "isSmall && stage");
  if (source.includes('const readPlan = ["core/routing.md"];')) {
    restore('const readPlan = ["core/routing.md"];', "const readPlan = [];");
    restore('readPlan.push(\n      "profiles/context-selection.md"', 'readPlan.push(\n      "core/routing.md",\n      "profiles/context-selection.md"');
  }
  routeModule = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
}
const { route } = await import(routeModule);
console.log(process.argv[2], "intent existing requested stage eligible routing context files");
for (const intent of ["adjust", "repair"]) {
  for (const existing of ["unknown", undefined, "no", "yes"]) {
    for (const stage of ["auto", "produce", "both"]) {
      const input = { schemaVersion: 1, intent, scope: "local", impact: "low", authorization: "implementation-requested", stage };
      if (existing !== undefined) input.existing = existing;
      const label = [intent, existing ?? "omitted", stage];
      try {
        const { stage: planned, productionEligible, readPlan } = route(input);
        console.log(...label, planned, productionEligible, readPlan.includes("core/routing.md"), readPlan.includes("profiles/context-selection.md"), readPlan.length);
      } catch (error) {
        if (existing !== "no" || error.message !== "Existing intent requires an existing subject") throw error;
        console.log(...label, error.message);
      }
    }
  }
}
'@
$matrix | node --input-type=module - r5
$matrix | node --input-type=module - fixed
```

### 路徑與位元組明細

以下皆相對於 `uiux-design/`。L0 三組路徑為空。以表中的頁面、平台、流程及模組補足共同檔案即可重建每組路徑。工作流和模組均按路徑去重。

- 修改前每個 L2 或 L3 案例共有 `SKILL.md`、`core/routing.md`、`profiles/context-selection.md`、`profiles/contexts/usage.md`、`core/quality.md`、`core/operations.md`。
- 修改後除間距外，共同檔案加入 `core/activation.md`。僅活動官網和內部作業台兩組保留 `profiles/contexts/usage.md`，兩者的預填輸入方式有值。
- `design`、`produce`、`both` 依階段分別帶 `workflows/design/guide.md`、`workflows/produce/guide.md` 或兩者。既有工作另帶 `workflows/existing/guide.md`，涵蓋明細、介紹、精進、重設計、間距、唯讀及新配對。重設計另帶 `workflows/design/contract.md`，未確認之前無法寫入。精進和唯讀案例各加 `core/audit.md`。
- 間距在 R5 前另帶 `profiles/products/content.md`、`profiles/platforms/web.md` 和 `workflows/existing/adjust.md`，以及上面對應的既有工作、Produce 和 `modules/visual/guide.md`。R5 初版的 7 份檔案為 `SKILL.md`、`core/activation.md`、`workflows/existing/guide.md`、`workflows/existing/adjust.md`、`workflows/produce/guide.md`、`modules/visual/guide.md`、`core/quality.md`。補正後加上 `core/routing.md`，已讀時可重用。

| 案例 | `profiles/products/` 的檔名 | `profiles/platforms/` 的檔名 | 專屬工作流程 | `modules/<領域>/guide.md` |
| --- | --- | --- | --- | --- |
| `public` | `commerce` | `mobile` | `workflows/creation/guide.md` | `visual`、`interaction`、`information`、`creativity` |
| `staff` | `tool` | `desktop` | `workflows/creation/guide.md` | `visual`、`interaction`、`motion`、`creativity` |
| `detail` | `commerce` | `mobile` | `workflows/existing/extend.md` | `visual`、`interaction`、`information` |
| `orders` | `commerce` | `web` | `workflows/existing/extend.md` | `visual`、`interaction`、`information` |
| `refine` | `tool` | `desktop` | `workflows/existing/refine.md` | `visual`、`interaction`、`motion` |
| `redesign` | `tool` | `desktop` | `workflows/existing/redesign.md` | `information`、`interaction`、`visual`、`aesthetics` |
| `unknown` | — | — | `workflows/creation/guide.md` | `visual`、`information`、`interaction`、`motion`、`creativity` |
| `readonly` | `tool` | `desktop` | `workflows/shared/audit.md` | `visual`、`interaction`、`motion` |
| `event-signup` | `presentation` | `mobile` | `workflows/existing/extend.md` | `information`、`interaction`、`visual` |
| `internal-signup` | `tool` | `desktop` | `workflows/existing/extend.md` | `interaction` |

| 檔案 | R5 前 UTF-8 位元組 | R5 初版及補正後 UTF-8 位元組 |
| --- | ---: | ---: |
| `SKILL.md` | 5,419 | 2,273 → 2,402 |
| `core/activation.md` | — | 3,019 → 3,258 |
| `core/audit.md` | 1,845 | 1,845 |
| `core/operations.md` | 3,218 | 2,933 |
| `core/quality.md` | 2,314 | 2,314 |
| `core/routing.md` | 5,632 | 4,021 → 4,567 |
| `modules/aesthetics/guide.md` | 5,543 | 5,543 |
| `modules/creativity/guide.md` | 1,257 | 1,257 |
| `modules/information/guide.md` | 1,601 | 1,601 |
| `modules/interaction/guide.md` | 1,419 | 1,419 |
| `modules/motion/guide.md` | 1,013 | 1,013 |
| `modules/visual/guide.md` | 2,772 | 2,772 |
| `profiles/context-selection.md` | 3,652 | 2,976 |
| `profiles/contexts/usage.md` | 881 | 881 |
| `profiles/platforms/desktop.md` | 399 | 399 |
| `profiles/platforms/mobile.md` | 438 | 438 |
| `profiles/platforms/web.md` | 423 | 423 |
| `profiles/products/commerce.md` | 458 | 458 |
| `profiles/products/content.md` | 440 | — |
| `profiles/products/presentation.md` | 631 | 631 |
| `profiles/products/tool.md` | 634 | 634 |
| `workflows/creation/guide.md` | 566 | 566 |
| `workflows/design/contract.md` | 1,867 | 1,867 |
| `workflows/design/guide.md` | 1,639 | 1,639 |
| `workflows/existing/adjust.md` | 896 | 907 → 1,021 |
| `workflows/existing/extend.md` | 360 | 360 |
| `workflows/existing/guide.md` | 2,654 | 2,667 |
| `workflows/existing/redesign.md` | 839 | 839 |
| `workflows/existing/refine.md` | 507 | 507 |
| `workflows/produce/guide.md` | 1,373 | 1,373 |
| `workflows/shared/audit.md` | 1,024 | 865 |

### 代表性決策與獨立驗收

- 活動官網應從手機訪客查日期、地點與場次的目的出發，先讓人找到可報名的場次與主要按鈕。額滿應能換場次並保留輸入。內部作業台應維持櫃檯已選場次、用鍵盤連填兩筆，遇重複或儲存失敗時保留欄位、找得到錯誤並能重試。兩個靜態路徑前後都依預填證據分開。新版情境指引另補儲存失敗時保留表單輸入，以及將焦點移到出錯欄位的查核。這些是評分依據。
- 借書台精進要沿用既有樣式，具體修正在對應書目提示逾期。明確重設計可更換卡片與構圖，仍須保留續借、資料、限制和鍵盤操作。唯讀比較即使傳入矛盾的實作階段或寫入旗標，路由仍停在 Design。實機品質需要相同狀態下的畫面與互動紀錄。
- 無截圖但有相鄰元件時，訂單明細可依已知狀態、重試範圍和設計規範提出建議。完全缺乏平台、元件和品牌線索的失物招領案例保留未知，提出可驗證的假設。指定間距維持局部。報名排程與純資料庫索引皆依無介面影響退出，明確停用則優先退出。

先在獲准的隔離主機中，依原生探索機制掛載一份完整的修改前或修改後副本。核對目錄描述、實際路徑和入口雜湊，兩版使用相同主機、模型設定及案例背景。每次用新工作階段送原問句，記錄選用、有無誤觸、實際閱讀檔案、完整回覆及模擬檔案差異，再交由獨立人員依同一門檻評分。手動讀工作區入口只適合查選用後的指引效果。若發現解析路徑不符，先修正隔離測試副本，再判斷有無描述或路由缺口。真實主機盲測、實機操作及視覺品質本次均未執行。[主機安裝指南](../uiux-design/integrations/global-install.md) · [設計品質評測](design-quality/README.md)

## 執行紀錄

在 `uiux-motion-main` 以 Node.js 26.13.1 執行。

| 指令或檢查 | 結果 |
| --- | --- |
| `node tools/check-consistency.mjs` | 前 271 個檔案、後 273 個檔案通過版本、授權副本、JSON、入口中繼資料與相對連結查核。另從入口追蹤原有 31 個連結目標，全部可達，新增引用的 3 個標題錨點也存在。 |
| `node --test --test-isolation=none`，指定 `uiux-design/tests/` 下的 `activation`、`context`、`aesthetics-routing`、`ordinary-requests`、`reference-criteria`、`design-examples` 六份 `.test.mjs` | 修改前 33 項、修改後 35 項均通過。涵蓋低影響範圍、深度和手動覆核、明確停用、報名近似反例、唯讀與實作旗標衝突、參照按需載入及互動和色彩的既有回歸。 |
| `node evals/ordinary-prompts.mjs` | 14 組均只有問句及背景。兩組報名問句完全相同。 |
| `node evals/ordinary-routes.mjs`，以及帶目錄參數 `uiux-design` 重跑 | 兩次結果相同，前後 14 組輸入雜湊及預填分類一致。間距成本下降，三個退出案例均無讀取計畫。 |
| `node uiux-design/scripts/activation.mjs plan uiux-design/assets/defaults/activation-task.example.json --project-root . --global-file uiux-design/assets/defaults/preferences.example.json` | 通過，L2 列出入口、啟用及明選的 Motion 指南。偏好來源使用專案隨附的範例檔。 |
| `node uiux-design/scripts/context.mjs plan uiux-design/assets/defaults/product-context.example.json` | 通過，回傳 quick/Produce 共五個檔案。 |
| `node tools/run-tests.mjs` 搭配 `--test-isolation=none`、`--test-skip-pattern` 和暫存路徑的預載入設定 | 87 項通過、16 項需子程序的測試失敗，另獨立重現 Node `spawnSync` 的 `EPERM`。四項 ajv 與一項瀏覽器測試跳過。用名稱排除兩項會建立 Git 提交的測試。暫存限制在工作區，瀏覽器載入停用以避免讀取全域安裝。 |
| 在工作區暫存專案直接跑舊版 `uiux-motion/scripts/motion.mjs init` 和 `report` | 兩個指令皆成功，報告回傳 `revision: 0`、`discovered: 0`，暫存已清除。 |
| `npm run format:check` | 工作區未提供 Prettier，本次未執行。渲染、瀏覽器動效和 ajv 結構描述驗證也未取得結果。 |

### 小修資格補正

| 指令或檢查 | 結果 |
| --- | --- |
| `$matrix \| node --input-type=module - r5`、`$matrix \| node --input-type=module - fixed` | 兩輪各直接呼叫 `route` 24 次。R5 初版有 12 組未知或省略目標可實作。補正後這 12 組均回 Design。明確有無目標的實作資格維持原結果。四組已確認目標的捷徑均加入路由文件。 |
| `node --test --test-isolation=none`，指定上列六份路由與設計回歸測試 | 38 項通過。 |
| `node tools/check-consistency.mjs` | 1.5.0 的 273 個檔案通過。 |
| `node evals/ordinary-prompts.mjs` | 14 組各自只有問句及背景。兩組報名問句相同。 |
| `node evals/ordinary-routes.mjs`，以及帶 `uiux-design` 目錄參數重跑 | 兩次輸出一致。與 R5 初版相比，盲測輸入雜湊、分類與階段相同，間距捷徑清單新增 `core/routing.md`。 |
| 上列 activation 與 context CLI 範例 | 分別得到 L2 三檔及 quick/Produce 六檔。 |

本次執行受影響的檢查。完整測試套件未重跑，工作區沒有 Prettier，主機實際選用及盲評仍未驗證。
