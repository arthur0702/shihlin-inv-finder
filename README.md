# 士林電機變頻器參數與異常快速查詢助手 (Shihlin INV Param Finder)

專為現場 FAE 與電控工程師設計的 **Mobile-First PWA** 靜態網頁應用程式，支援 **SS2 / SA3 / SE3 / SC3 / SE5 / SF3** 六大系列變頻器參數、I/O 端子、異常代碼查詢與跨系列對照。

## 核心特色

- **離線優先 (Offline-First PWA)**：透過 `vite-plugin-pwa` 預先快取所有靜態資源與 `public/data/*.json`，首次開啟後即可「加入主畫面」並在無網路的工廠現場秒查。
- **模式 A：離線快速查詢（預設，免 API Key）**：
  - 六大系列大按鈕切換，單手與戴手套皆易點擊（按鈕高度 ≥ 44px）。
  - 四大頁籤：功能分類查詢、I/O 端子與 DIP 開關查詢、異常代碼 (Alarm)、跨系列比對。
  - 支援即時模糊搜尋、關聯參數跳轉與一鍵複製參數說明。
- **模式 B：AI 智慧問答（選用，BYOK 架構）**：
  - 使用者自行於右上角「設定」輸入 Gemini API Key（只存於瀏覽器 `localStorage`，提問時直接送到 Google Gemini API），並可更換模型名稱。
  - 先透過本機 JSON 檢索相關參數與異常作為 Context，再呼叫 Gemini API 生成附帶參數編號的調機步驟，避免幻覺。
- **高對比工業風介面**：預設支援深色模式（Dark Mode），減少在昏暗配電盤前看手機的眩光，並於頁首標示手冊版本號。

---

## 本機開發

```bash
npm install
npm run dev
```

## 更新 / 替換系列 JSON 資料

應用程式從 `public/data/{series}.json` 載入各系列資料（`SS2.json`、`SA3.json`、`SE3.json`、`SC3.json`、`SE5.json`、`SF3.json`），如需更新手冊版本，直接替換對應檔案並重新建置即可。

---

## 部署至 GitHub Pages

1. **設定 `vite.config.ts` 的 `base` 路徑**
   - 預設 `base` 為 `./`（透過 `process.env.VITE_BASE_PATH || './'`），可相容於多數子路徑與根目錄部署。
   - 若您的 GitHub Pages 網址為 `https://<username>.github.io/<repo-name>/`，建議於建置時指定 `VITE_BASE_PATH=/<repo-name>/`（或在 `vite.config.ts` 直接將 `base` 改為 `'/<repo-name>/'`）。

2. **建置靜態檔案**
   ```bash
   # Windows PowerShell 範例：
   $env:VITE_BASE_PATH="/shihlin-inv-finder/"; npm run build
   ```

3. **發布 `dist/` 資料夾**
   - 可使用 GitHub Actions（建議：設定 Pages Source 為 GitHub Actions，上傳 `dist/` artifact）或 `gh-pages` 套件將 `dist/` 推送至 `gh-pages` 分支即可完成部署。
