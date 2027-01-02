# UIUX Design 1.5.0

[English](README.md) | 繁體中文

單一 Agent Skill，涵蓋視覺、資訊、動態與互動設計、創意探索、美感判斷、模板，以及系統化的 UI/UX 精進。一個 Skill、七個專業模組，按需載入。

**本倉庫沿用原名 uiux-motion。** 可安裝的正式 Skill 是 [`uiux-design/`](uiux-design/SKILL.md)。早期的動態工具保留在 `uiux-motion/`，僅是相容用的轉接層，不是第二個 Skill。

## 安裝與升級

Clone 或 pull 本倉庫，把 **`uiux-design/`**（含 `SKILL.md` 的目錄）複製到你的 Agent 所支援的 skills 目錄。確認新版運作正常後，才移除或停用舊的 uiux-motion Skill；請勿刪除專案內的 `.motion` 資料。不需要 MCP。若主機不支援 Skill 探索，請直接要求 Agent 讀取 `uiux-design/SKILL.md`。

建議安裝在使用者層級，依相關度以 L0–L4 自動啟用，並保留各專案自己的狀態；不要把整份 Skill 貼進常駐指令。詳見[主機安裝指南](uiux-design/integrations/global-install.md)、[啟用策略](uiux-design/core/activation.md)與[設定](uiux-design/core/configuration.md)。不會自動修改主機設定，也沒有背景服務；仍可在專案層級固定使用。

## 使用範例

- 用[美感模組（Aesthetics）](uiux-design/modules/aesthetics/guide.md)比較這兩版，哪一版更符合品牌氣質？請指出哪裡像套版、哪些細節值得保留，只提供建議。
- 使用 uiux-design 重新設計這個儀表板的視覺呈現。
- 「做一頁課程報名表」「新增訂單明細」「讓這個頁面更好用」都能表達介面需求。
- 使用 uiux-design 的 motion 模式，精進所有現有的互動動畫。
- 使用 uiux-design 稽核整個應用程式，包括缺少的回饋與視覺機會。
- 使用 uiux-design 比較數種原創方案，並在改動程式碼前提供可互動的預覽。

Visual 也涵蓋展示型動畫與動態材質；Motion 偏重操作與狀態。依產品、主要操作、平台和畫面證據選用[設計判準](uiux-design/modules/aesthetics/criteria.md)，每個主題各有一份按需載入的指引：[儀表板改版](uiux-design/modules/information/dashboard-redesign.md)、[色彩分工](uiux-design/modules/visual/color-roles.md)、[表面細節](uiux-design/modules/visual/surfaces.md)、[導覽模式](uiux-design/modules/interaction/navigation-patterns.md)、[操作回饋](uiux-design/modules/interaction/feedback-patterns.md)與[載入與等待](uiux-design/modules/motion/references/loading.md)。這些指引不會擴大單點小修的範圍。支援逐項的全量或增量審核、智慧模板、設計系統，以及跨 Agent 接續。

一般需求無須點名技能。選用後，依專案、頁面目的、主要操作、平台、輸入方式與既有視覺選擇指引。指定範圍的小修直接走局部流程，只要意見的任務維持唯讀。詳見[情境選擇](uiux-design/profiles/context-selection.md)與[路由](uiux-design/core/routing.md)。

主機依它能看見的版本和描述決定是否選用。驗證前請核對主機解析出的檔案和本專案。若主機允許讀取工作區，也可明確指定讀取專案版。選用的 CLI 處理結構化路由。重現方式見[盲測與靜態比較](evals/README.md#ordinary-requests-in-traditional-chinese)。

## 它如何決定要做什麼

Profile 把產品目的與平台、媒介分開。意圖為 Create、Extend、Adjust、Refine、Redesign、Repair、Audit、Explore、Validate、Migrate、System、Learn 或 Resume 之一。Design 與 Produce 是各自獨立的階段：簡單的局部修正不需要完整的設計合約；僅設計或唯讀的任務絕不代表允許寫入產品。自然語言的分類與設計本身仍由 Agent 負責。詳見[情境架構](docs/context-architecture.md)與[情境選擇](uiux-design/profiles/context-selection.md)。

## 設計資源

[UI Moments](uiux-design/integrations/providers/ui-moments/guide.md) 是選用的外部參考來源：固定來源版本下的 884 筆索引（僅中繼資料）、離線詞彙搜尋、來源與授權查詢，以及需明確指示、有大小上限的網路取得。不需要 MCP，也不必安裝函式庫。只提供 `SKILL.md` 的主機在授權下可以使用公開連結，但沒有檔案存取就無法使用本機索引與腳本。

## 選用 CLI

需要 Node.js 18+，沒有執行期相依套件。統一的 registry 放在目標專案的 `.uiux/` 目錄：

```sh
node /path/to/uiux-design/scripts/uiux.mjs init
node /path/to/uiux-design/scripts/uiux.mjs migrate REV   # 僅在存在 .motion/registry.json 時；REV 以 `list` 讀取
node /path/to/uiux-design/scripts/uiux.mjs report
```

遷移不會破壞原資料，並會把舊證據標記為需重新驗證。更多資料：[架構](docs/architecture.md)、[Skill](uiux-design/SKILL.md)、[工具](uiux-design/core/tooling.md)、[驗收](docs/unified-acceptance.md)。

## 既有專案與規格書

改善既有專案時可用的唯讀輔助指令（文字輸出，加 `--json` 供機器讀取）：

```sh
node /path/to/uiux-design/scripts/uiux.mjs check     # 依優先順序列出可能的設計與體驗問題，附檔案與行號
node /path/to/uiux-design/scripts/uiux.mjs status    # 上次儲存設計狀態之後有哪些檔案變動、影響哪些已存檢查
node /path/to/uiux-design/scripts/uiux.mjs sync      # 把這些檢查標為過期（只寫入 .uiux/registry.json）
```

`check` 是靜態掃描（網頁、Swift、Kotlin、Dart、Android 版面 XML、React Native），列出的是候選項目，不代表涵蓋全部。若要在開發前先取得可審查的設計規格，skill 可以產生單一 HTML 規格書（所有元件狀態、淺深色、設計變數、對比度、網格與規格標註），內嵌機器可讀 JSON，並設有待核准的閘門：`node /path/to/uiux-design/scripts/spec.mjs init|validate|build|check|approve`。已建好的範例在 [`uiux-design/assets/examples/design-spec.example.html`](uiux-design/assets/examples/design-spec.example.html)；規則見 [spec-sheet.md](uiux-design/workflows/design/spec-sheet.md)。

## 開發

```sh
npm install        # 只有開發相依套件：ajv、prettier
npm test           # 執行全部測試（Node 18+）
npm run check      # 版本、LICENSE/NOTICE 副本、JSON、Markdown 連結
npm run format     # 以 prettier 格式化 *.mjs；`npm run format:check` 僅檢查
npm run verify     # check + format:check + test，與 CI 相同
```

發佈版本以 `package.json` 為準；若 CHANGELOG 或任一 README 不一致，`npm run check` 會失敗。見 [CHANGELOG](CHANGELOG.md)。

## 授權

原創專案內容以 [Apache License 2.0](LICENSE)（SPDX：Apache-2.0）授權，署名請見 [NOTICE](NOTICE)。可獨立安裝的 `uiux-design/` 目錄內含這些檔案的副本。第三方素材保留各自的授權；請見 [UI Moments MIT 聲明](uiux-design/integrations/providers/ui-moments/LICENSE.ui-moments)與[上游致謝](https://github.com/guanmo-ai/ui-moments/blob/cd49fd207d9333d3c442ffdbf39a9b3b055d358f/CREDITS.md)。本授權不會對所引用的第三方素材或程式碼重新授權。
