# kr-brokerage-fee 專案知識庫

> 最後壓縮日期：2026-12-26
> 本檔為 `kr-brokerage-fee` 專案專屬知識；壓縮後建議 ≤ 150 行。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 讓在韓國租屋（전세·월세）或買房（매매）的使用者，在簽約當下 10 秒內本機檢算「法定仲介費上限＋營業稅」，避免被房仲超收복비。

### 🏛️ 不可動憲法原則
- 歸類為 **(A) 硬法規地區限定（`KR`）**，產品內文維持 `ko`＋`en` 雙語、公開目錄 18 語系並標記 `data-region="KR"`。
- 計算結果與「？」說明明確標示「僅供本機試算參考，非正式法律／稅務意見」與法規依據（공인중개사법 시행규칙 별표 1）。
- 100% 本機零上傳、零 CDN、可離線單檔運行，嚴守無印極簡品味與等寬數字防抖動。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-26`：使用者全權授權方案 B 自動化批次產線建置並標記為 `v001 · Beta`，遇 GitHub 建倉速率限制時保留乾淨本機 commit 並留下一鍵補推指令，不無限重試。

## 💡 第二層：給人看的技術真相與決策依據

- `2027-01-01`｜`calculator-kit` 單一引擎與 `lookup.range` 型別坑｜`lookup.range` 回傳 JSON 參數中的字串（如 `"250000"`）而非 `BigInt`，若直接經 `logic.if` 匯出會與 `tier.whole` 的 `BigInt` 混型導致 R230 `deepStrictEqual` 失敗；一律再過一層 `math.add(x, { int: "0" })` 正規化為 `BigInt`。
- `2027-01-01`｜`reviewDue` 與開放試算解耦｜`descriptor.json` 保留已雙核的 `2021-10-19`～`2026-12-31`（`toExclusive: "2027-01-01"`）區間以滿足 M04 跨年阻擋測試，同時 `fee-calc.js` 傳入 `DEFAULT_EVAL_DATE = '2026-06-01'` 並由 `checkReviewDueStatus()` 依實際首爾日期顯示非阻斷式琥珀提示（`reviewDue: '2027-01-01'` 不順延）。
- `2027-01-01`｜元單位無條件捨去（`TRUNC`）｜韓國《공인중개사법》禁止超收哪怕 1 韓元（초과수수）；`LAW-SPEC.md` 5 筆基準案例皆為整數，`TRUNC`/`FLOOR`/`HALF_UP` 同值，採 `TRUNC` 與舊引擎 `Math.floor` 完全一致且更安全。
- `2026-12-26`｜`history.mjs` `fixedHTML` 隔離正則檢查｜封存單檔時會掃描所有 `localStorage.` 呼叫，僅允許 `getItem/setItem/removeItem`；不可在 `app.js` 使用 `localStorage.clear()` 或 `Object.keys(localStorage)`，錯誤逃生按鈕改用 `removeItem` 搭配記憶體重設更安全。
- `2026-12-26`｜`verify.mjs` 禁止 `offline.html` 出現 `location.reload`｜離線單檔錯誤恢復應重設狀態並重新渲染 UI，不可呼叫 `location.reload()`。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- `2027-01-01`｜換代為 `calculator-kit` 單一引擎（`v003`）｜`fee-calc.js` 改用 `calc-kit.js`＋`calc-descriptor.js` 編譯驅動，`parseManToWonString` 直接呼叫 `CK.parseStrictInputNumber(..., { digits: 4 })` 以 BigInt 精確轉換萬원→韓元；保留 `kr-brokerage-fee.state`（v1 鏡像回退）並新增 `kr-brokerage-fee.state.v2` 無損遷移。
- `2027-01-01`｜首屏預設範例 `Sale 8.5 eok` 與手機頂端結果條｜回應 `docs/REVIEW.md`（86→93 分），首訪預設載入 `85000` 萬원顯示 `₩3,740,000`，按 Reset 則清空回 `—` 並提供 Undo Toast；`type="text" inputmode="decimal"` 允許直接貼上千分位逗號與全形數字並完整顯示無效輸入。
- `2026-12-26`｜整數千分率（`ratePerMille`）計算｜以 `tier.whole`（`rateDenominator: 1000`, `TRUNC`）與 `math.mulDivRound` 取代浮點小數相乘，避免 `850000000 * 0.004` 浮點誤差。
- `2026-12-26`｜輸入單位採用「만원」並支援小數｜符合韓國房仲報價習慣（如 `85000` = `8억 5,000만원`，報價 `137.5` = `137만 5,000원`），輸入框下方即時顯示完整韓元／億萬單位防誤讀。

### 🚫 故意不做／已否決方案
- `2026-12-26`｜不於主頁硬塞 18 語系翻譯或雙幣別換算｜此為韓國法規專用工具，維持 `ko`/`en` 雙語與 KRW 單幣別以降低心智負擔。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無待壓縮項目）
