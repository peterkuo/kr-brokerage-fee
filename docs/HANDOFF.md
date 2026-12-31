# kr-brokerage-fee 專案交接

## 專案定位與例外記錄
- **產品名稱**：`부동산 복비 상한 검산기` / `Korea Brokerage Fee Cap`（slug: `kr-brokerage-fee`）
- **產品分類**：**(A) 硬法規／硬格式地區限定 App**（ISO 3166-1 alpha-2: `KR`，頁面與公開清單皆標註 `data-region="KR"`）
- **語系豁免**：依 `../webapp-kit/languages.md` (A) 類豁免條款，產品 UI（`locales.js`）僅實作 `ko` 與 `en`，其他語系安全回退至 `en`；公開清單用 `tools/directory-names.json` 已填齊 18 語系簡短名稱並註明適用韓國。
- **版本狀態**：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）
- **法規依據**：韓國《공인중개사법 시행규칙》제20조 별표 1（2021.10.19 施行基準）、월세 5,000 萬未滿 `×70` 換算特例、일반과세(`+10%`) vs 간이과세(별도 0%) 營業稅區分；結果區與「？」說明均明示僅供本機試算參考、非正式法律／稅務意見。

## 檔案分工與資料保存
- `fee-calc.js`：純計算引擎（無 DOM 依賴、整數千分率防浮點誤差），供 `app.js` 與 `tools/verify.mjs` 共用。
- `app.js`：表單狀態、URL `#` 參數分享（`prop` / `deal` / `amt` / `rent` / `vat` / `quote`）、`localStorage` 安全讀寫（僅用 `getItem`/`setItem`/`removeItem` 以通過 `history.mjs` 隔離檢查）、Top Layer `#toast`（`popover="manual"`，含重設 Undo）與全域錯誤自救列。
- `site.js`：獨立安裝更新守衛（`isInputDirty()` 保護輸入中不重載）與正式站 `/kr-brokerage-fee/` GoatCounter 計數。
- `offline.html`：由 `node tools/offline.mjs` 建置之零外部依賴單檔離線版（支援 `Ctrl+S` / `⌘S` 與 `? → Download offline HTML`）。

## 已測項目與結果
- `node --test tools/verify.mjs`：21/21 PASS（涵蓋住宅買賣／租賃級距與限額、월세 `×70`/`×100`、오피스텔、주택 외 `0.9%`、報價超收檢核、18 語系公開目錄名、離線單檔、SW 快取隔離、GoatCounter 隔離、無孤兒控件）。
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs kr-brokerage-fee --strict`：PASS（0 errors, 0 warnings）。
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs kr-brokerage-fee`：PASS（5/5 gates：clean-load、corrupt-storage、3 viewports overflow、offline-mode、rapid-clicks）。
- 額外無頭 Edge CDP E2E 實測：桌面（`1280×800`）與手機（`390×844`）20 個可見控件 Hit-Test 全部無裁切無遮擋且手機按鈕 ≥ 44×44px；`ko`/`en` 切換、快速範例、월세 ×70、報價超收警告、重整還原、Reset＋Undo、`?` 說明彈窗與 `file://` 開啟 `offline.html` 皆 PASS、0 console/pageerror。
- 實機待測項目：iPhone Safari / Android Chrome 實機加入主畫面、螢幕鍵盤彈出捲動與頂端安全區清晰度。

## GitHub 建倉冷卻狀態與一鍵補推指令
- **本機 Git 狀態**：`main` 分支已完成乾淨初始提交（`v001 · Beta`）。
- **目前阻礙（Rate Limit Cooldown）**：檢查 `gh-throttle.mjs status` 時，`createRepository` 處於冷卻中（`blockedBy: "cooldown"`，`cooldownUntil: "2026-12-26T04:30:53.566Z"`，即台灣時間 `2026-12-26 12:30:53`，由同工作區 `kr-jeonse-guard-dev` 登記 GitHub createRepository rate limit）。依指示未重複撞倉，保留乾淨本機 commit 與本補推指令。
- **遠端預計位置**：`peterkuo/kr-brokerage-fee`（Public，Pages source `main` `/`）→ `https://peterkuo.github.io/kr-brokerage-fee/`（公開清單投遞標記 `data-region="KR"` + `Beta`）。
- **冷卻結束後一鍵補推指令（於 `C:\projects\webApp\kr-brokerage-fee` 執行）**：

```powershell
node C:\projects\webApp\webapp-kit\tools\gh-throttle.mjs acquire --wait 300 --wait-cooldown --owner kr-brokerage-fee-dev; if ($LASTEXITCODE -eq 0) { gh repo create peterkuo/kr-brokerage-fee --public --source=. --remote=origin --description "Checks statutory Korean real estate brokerage commission ceilings (복비) and VAT for sale, Jeonse, and Wolse transactions."; git push -u origin main; gh api -X POST repos/peterkuo/kr-brokerage-fee/pages -f "source[branch]=main" -f "source[path]=/" -f build_type=legacy; gh api -X PATCH repos/peterkuo/kr-brokerage-fee -f homepage="https://peterkuo.github.io/kr-brokerage-fee/"; node C:\projects\webApp\webapp-kit\tools\publish-app.mjs kr-brokerage-fee --publish --queue }
```

## 本機預覽、測試與 Local 清單指令
```powershell
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs kr-brokerage-fee --strict
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs kr-brokerage-fee
node C:\projects\webApp\webapp-kit\tools\catalog.mjs --refresh
```

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T08:45:00.868Z
- **GitHub 儲存庫**：https://github.com/peterkuo/kr-brokerage-fee（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/kr-brokerage-fee/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs kr-brokerage-fee --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。

- 2026-12-29 v003 本機候選修正 KR-BROKERAGE-FEE-P1-001 負押金被當成零仍判報價超額 / KR-BROKERAGE-FEE-P3-001 說明缺少作品目錄入口。原例、恢復、離線與工具檢查見 T3 wave2 回條。未提交、未發布，待獨立複驗。

- T3 phase9 v003，本機靜態修正 css-grid-unbounded-single-col、css-top-gap-double-safe-area、header-language-select。網頁與離線測試見 phase9/T3/kr-brokerage-fee.json。LAW_META 與複核提示待查證，未找到原有 reviewDue，未推定日期或更動公式。未提交或發布，待獨立複驗。

## A 軌 `calculator-kit` 同位取代紀錄（2027-01-01，v003）
- **架構與來源**：保留既有 repo、Pages 網址、PWA 識別、`ko`/`en` 雙語、`KR` 徽章、`Beta` 標記與所有未提交之 v003 修正（`#moreApps`、`#language` 收進「？」、CSS 安全區與網格修正），並由 `tools/calculator-kit/descriptor.json`＋`tools/oracles/index.json` 編譯產出 16 個自包含檔案（`calc-kit.js`、`calc-descriptor.js`、`tools/calculator-kit/*`、`tools/oracles/index.json`、`tools/batch-profile.json`、`tools/batch-probes.mjs`）。
- **單一引擎接線**：`fee-calc.js` 改為 `calculator-kit` 薄轉接層（零公式雙寫），導出 `LAW_META`（嚴格鏡像 `descriptor.json`，保留 `reviewDue: '2027-01-01'` 不順延）、`STORAGE_KEYS`、`checkReviewDueStatus`、`parseManToWonString`（精確 `digits: 4` BigInt 萬원→韓元換算）、`isValidStateV2`／`transformV1ToV2`／`projectV2ToV1` 與全部既有 API；`sw.js` 已納入 `./calc-kit.js` 與 `./calc-descriptor.js`；`offline.html` 已透過 `node tools/prepare-preview.mjs` 重建。
- **Parity Matrix 摘要（零功能閹割）**：
  - `preserved`：住宅買賣／租賃各 6 級距與限額、월세 `×100`/`×70`/零月租、주거용 오피스텔 ≤85㎡（0.5%/0.4%）、非住宅 0.9%、一般／簡易營業稅、報價超收 검산、萬元 4 位小數與億萬單位提示、URL `#hash` 分享、摘要複製、Reset+Undo Toast、`ko`/`en` 切換、`#moreApps`、`#versions`、GoatCounter 隔離、單檔離線。
  - `improved`：引擎級嚴格輸入驗證（`KR-BROKERAGE-FEE-P1-001` 負數／空值／科學記號／過長小數全面撤回結果並停用複製／分享，移除舊 DOM capture hack）、首屏預設範例 `Sale 8.5 eok`（`₩3,740,000`）、手機版新增頂端非固定 `.mobile-result-bar`（`390×844` 首屏即見上限金額、3 顆快速範例單排、44×44px 熱區全達標）、補齊 `LAW_META` 與非阻斷式 `reviewDue` 提示條、`localStorage` `kr-brokerage-fee.state` → `kr-brokerage-fee.state.v2` 無損遷移與 v1 鏡像回退。
  - `documented`：保留 `TRUNC`（原 `Math.floor` 1 원 미만 절사），確保絕不超收 1 韓元；`LAW-SPEC.md` 5 筆基準案例皆為整數，`TRUNC`/`FLOOR`/`HALF_UP` 完全一致。
- **2027-01-01 法規跨年確認**：查核確認國土交通部令 제1611호（2026-08-28 施行）並未更改《공인중개사법 시행규칙》별표 1 費率；本輪不變更 `docs/LAW-SPEC.md` 亦不自動順延 `reviewDue`（維持 `2027-01-01` 並以非阻斷式琥珀條提示覆核，開放正常試算）。
- **驗收證據**：
  - `check-law-spec.mjs kr-brokerage-fee --require-r0-verified`：PASS（`R0-VERIFIED`，2 筆來源、5 筆抽驗、2 筆雙核紀錄）。
  - 三方影子對拍（`origin/main:fee-calc.js` × 新版 `calculator-kit` 引擎 × 24 筆獨立 Oracle＋1 筆負數缺陷例，共 1,525 組）：PASS（`matched=1524`, `oracleVerifiedCount=25`, `invariantCheckedCount=1525`, `regressions=0`, `bothWrong=0`, `unresolved=0`, `legacyBugsFixed=["KR-BROKERAGE-FEE-P1-001-NEG-DEPOSIT"]`）。
  - 雙向回退演練（v1→v2→編輯→回退 v1→編輯→再升 v2）與毀損 v2 保留測試：PASS。
  - `node --test tools/verify.mjs`：26/26 PASS。
  - `node tools/verify-calc-app.mjs kr-brokerage-fee --require-law-spec --smoke`：PASS（`oracleCount=24`, `r230Checks=8`, `stability-lint --strict: 0 error / 0 warn`, `stability-smoke: 8/8 gates`）。
  - Chrome 實測與截圖評審 2.1（`1280×800` 桌機、`390×844` 手機、`file:// offline.html`）：**93 / 100（0 P0 / 0 P1 / 2 P2 微瑕：`390px` 下 `Officetel ≤85㎡` 斷在 `85` 與 `㎡`、手機首屏底部露出重複結果卡標題）**，`desk scrollW/H=1280×800`、`mob scrollW=390`、`hdrH=47px`、`smallBtns=[]`、0 console/pageerror。
  - **後續建議（不阻塞本次）**：待下次 R0 年度覆核時正式檢視是否將 `docs/LAW-SPEC.md` `reviewDue` 展延；若需消除 `390px` 微瑕可微調 `Officetel ≤85㎡` 標籤不換行。
