# 安裝與維護指南

給維護 app 的人（Sam 和之後的同學）。

## 在自己電腦上執行

1. 安裝 Node.js 22（nodejs.org）和 Git。
2. `git clone https://github.com/0thebryan-pixel/6083-Overlooking-scouting` 並 `cd` 進去。
3. `npm install`，然後 `npm run dev`，打開它印出的網址。
4. `npm test` 跑全部測試。`npm run build` 檢查型別並建置。

每次推送到 `main` 都會自動跑測試並發布到 GitHub Pages（`.github/workflows/deploy.yml`）。手機下次連網打開 app 就會更新。

## 檔案在哪

| 資料夾 | 內容 |
| --- | --- |
| `src/core/` | 所有邏輯，沒有畫面：比賽紀錄、QR、數據、輪班、核對、CSV。測試放在每個檔案旁邊。 |
| `src/scout/` | 偵察員手機畫面。 |
| `src/hub/` | 主控台筆電頁面。 |
| `src/seasons/` | 每個遊戲一個檔案。**每季只需要寫這個檔案。** |
| `src/config/team.ts` | 名單、賽事代碼、隊號、每班場數、使用哪個賽季。 |
| `src/i18n/i18n.ts` | 所有畫面文字（英文和繁體中文）。 |
| `docs/BUILD_PLAN.md` | 計畫和工作清單。 |

## 新賽季（開季週）

1. 複製 `src/seasons/demo.ts` 成 `src/seasons/2027.ts`。
2. 依照規則手冊填寫：
   - `phases`：通常是 auto、teleop、endgame 和時間長度。
   - `actions`：偵察員要點的每個按鈕。`kind: 'tap'` 計次，`kind: 'hold'` 計秒。`code` 是 1–2 個英數字，不能重複。每階段的 `points` 用來預測分數。
   - `endgame`：終局選項和分數。
   - `tags`：賽後問題，`bool`（是/否）或 `level`（1–4）。
   - `tbaChecks`：哪個 TBA `score_breakdown` 欄位要和哪些動作比對。用第 0 週比賽在 TBA 上確認真正的欄位名稱。
   - `pickWeights`：選隊初始權重。
   - `pit`：維修區偵察題目。`kind` 是 `choice`（要給 `options`）、`number`（可加 `unit`）、`yesno` 或 `text`；`category` 用來分組。id 不能重複；答案依 id 儲存，所以改 id 會讓舊答案對不上。拿掉 `pit` 就會隱藏維修區偵察頁。
3. 在 `src/config/team.ts` 把 `SEASON` 改成新設定，並更新 `EVENT_KEY` 和 `ROSTER`。
4. `npm test`：賽季檢查會告訴你代碼重複、階段錯誤或不存在的數據。
5. 推送。舊賽季的 QR 會被新賽季拒絕，這是刻意的。

## 版本號

app 名稱下方的版本是 `主版號.次版號.commit 數`，例如 `v0.9.212`。最後一個數字是 commit 的數量，所以每次 push 都會自動變成新版本。有重大更新時，把 `package.json` 的 `version` 主版號或次版號加一；那裡的第三個數字不會用到。在筆電上把滑鼠移到版本號上可以看到 commit id。

## 程式規則

- 多個小 commit，訊息清楚（`feat:`、`fix:`、`docs:`）。
- 每個檔案開頭寫註解說明它負責什麼。
- 新邏輯放在 `src/core/`，先寫測試。
- 畫面使用隊上的 `@team6083/ui`（見 ui.cmsrobotics.org）。
- 絕對不要 commit 偵察資料。
