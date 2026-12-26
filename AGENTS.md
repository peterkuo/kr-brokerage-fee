# kr-brokerage-fee 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

## 地區限定與語系例外

- **產品分類**：**(A) 硬法規／硬格式地區限定 App**
- **適用地區代碼（ISO 3166-1 alpha-2）**：`KR`（南韓，頁面與公開清單標註 `data-region="KR"`）
- **法規依據**：韓國《공인중개사법 시행규칙》제20조 별표 1（2021.10.19 施行基準）之住宅、주거용 오피스텔（≤85㎡）及住宅外仲介報酬上限費率、限額與月租換算（未滿 5,000 萬採 ×70 特例）與一般／簡易課稅營業稅規則。
- **語系豁免**：依 `../webapp-kit/languages.md`「(A) 類硬地區限定 App 免硬翻 18 語系 UI 豁免條款」，產品內文 UI（`locales.js`）僅提供目標國母語（`ko`）＋英文（`en`），其餘瀏覽器語系一律安全回退至 `en`；公開清單用的 `tools/directory-names.json` 仍維持完整 18 語系簡短名稱並註明適用地區（Korea）。
- **Beta 標記**：首版以 `v001 · Beta` 發表（`version.js` 維持 `RELEASE = 'v001'`，頁首署名同行顯示 `v001 · Beta by TaiOne`）。

## 共通施工流程

- 每次施工先依共用開工流程檢查規範更新，再依序閱讀 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先完整讀完第一層與第二層，絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區。
- 修改交付內容後，先執行 `node tools/prepare-preview.mjs`，再通過 `node --test tools/verify.mjs` 及共用庫 `node ../webapp-kit/tools/stability-lint.mjs kr-brokerage-fee` 與 `node ../webapp-kit/tools/stability-smoke.mjs kr-brokerage-fee`。
- 公開發布時使用 `node ../webapp-kit/tools/publish-app.mjs kr-brokerage-fee --publish --queue`（避免與其他 App 搶 `webApps` 鎖），並以 `gh-throttle.mjs` 遵守 GitHub 建倉速率限制。
