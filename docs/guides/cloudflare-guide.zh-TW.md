# 切換到 Cloudflare（雲端同步）

App 可以放在 Cloudflare 上（取代 GitHub Pages，或兩者並存）。一個 Cloudflare **Worker**
同時提供 App 和小型 API（`/api/...`），**D1** 資料庫（雲端的 SQLite）保存比賽紀錄。全部使用
免費方案。QR 照常運作；雲端同步只是額外的管道，在「設定」輸入金鑰前都是關閉的。

程式碼：`cloud/`（伺服器）、`src/core/cloud.ts`（App 端）、設定 >「雲端同步」卡片、資料頁 >
「雲端同步」卡片。

## 可以做什麼

- 主控筆電在資料頁按 **與雲端同步**：所有紀錄上傳，並下載其他主控上傳的紀錄。兩台筆電（或家裡的電腦）
  保持一致。
- 給隊友的 **檢視金鑰**：可以下載所有資料，但不能修改。
- 選用的 TBA 代理（`/api/tba/...`），手機不需要 TBA 金鑰。

## 一次性設定（約 15 分鐘）

需要 Node 22 和免費的 Cloudflare 帳號（dash.cloudflare.com）。

1. 安裝並登入：
   ```sh
   cd cloud
   npm ci
   npx wrangler login
   ```
2. 建立資料庫，把印出的 `database_id` 貼到 `cloud/wrangler.jsonc`（取代 `0000...`），並 commit：
   ```sh
   npx wrangler d1 create scouting
   ```
3. 建立資料表：`npm run db:migrate:remote`
4. 設定金鑰（每個指令會要你輸入值；用長的隨機字詞，不要用學生名字）：
   ```sh
   npx wrangler secret put TEAM_KEY   # 主控筆電：讀 + 寫
   npx wrangler secret put VIEW_KEY   # 隊友：只能讀（選用）
   npx wrangler secret put TBA_KEY    # 你的 TBA 讀取金鑰（選用）
   ```
5. 建置 App 並部署：
   ```sh
   cd .. && npm run build && cd cloud && npm run deploy
   ```
   Wrangler 會印出網址，例如 `https://overlooking-scouting.<you>.workers.dev`。
6. 打開該網址，到 **設定 > 雲端同步**，伺服器網址留空，輸入隊伍金鑰，按 **測試連線**，再按
   **儲存雲端設定**。
7. 到 **資料** 頁按 **與雲端同步**。

## 從 GitHub 部署（選用）

在 repo：Settings > Secrets and variables > Actions，新增 `CLOUDFLARE_API_TOKEN`（Cloudflare
後台 > My Profile > API Tokens >「Edit Cloudflare Workers」範本，再加 D1 Edit）和
`CLOUDFLARE_ACCOUNT_ID`。之後到 Actions > **Cloudflare** > Run workflow。不論哪種方式，
每次 push 都會跑 `cloud/` 的測試。

## 切換當天檢查表

瀏覽器資料只屬於一個網址。GitHub Pages 網址上的主控紀錄，在 Cloudflare 網址上**看不到**。
用以下其中一種方式搬移：

- **最簡單：** 在舊的（GitHub Pages）網站，設定 > 雲端同步 填入完整的 Cloudflare 網址和隊伍金鑰，
  按同步。再打開新網址，再同步一次。
- **離線：** 舊網站 資料 > 下載備份 CSV，到新網站 從備份還原。隊伍備註也一樣。

接著：
- 偵察員在有網路時打開新網址一次，重新加入主畫面。
- 在新網址於練習時用過之前，GitHub Pages 先保留。若要從 GitHub Pages 網站呼叫 API，
  `wrangler.jsonc` 的 `ALLOWED_ORIGINS` 保持 `*`，或設成 `https://0thebryan-pixel.github.io`。

## 本機測試（不需 Cloudflare 帳號）

```sh
cd cloud
cp .dev.vars.example .dev.vars        # 本機金鑰
npm run db:migrate:local
cd .. && npm run build && cd cloud
npx wrangler dev                      # App + API 在 http://localhost:8787
npm test                              # 19 個伺服器測試，在 Cloudflare 的執行環境中跑
```

## 注意事項

- 免費方案：每天 10 萬次 API 請求、讀取 500 萬列、寫入 10 萬列（台灣時間早上 8 點重置）；
  載入 App 本身免費且不限次數。一場賽事約 500 筆紀錄。每次同步只上傳新增或修改的紀錄，每次請求
  25 筆，讓每次請求都在免費方案每次 10 毫秒 CPU 的限制內。每場比賽後同步一次，用量也遠低於免費額度的 1%。
  萬一超過限制，同步會失敗到重置為止；已存資料不受影響，QR 也照常可用。
- 紀錄比對方式和掃 QR 相同（賽事 + 場次 + 站位 + 偵察員）。較新的版本會取代舊的；主控設定的
  「停用」標記也會同步。
- 如果主控修改了紀錄的場次或站位，舊版本會以舊的鍵留在伺服器上。若有影響，請改用停用。
- 金鑰絕對不要放進 repo。用 `npx wrangler secret put TEAM_KEY` 更換金鑰，並在每台筆電的設定重新輸入。
