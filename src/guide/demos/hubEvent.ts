// Guide demo scripts: the hub laptop's event pages. Scan (read scout QR codes), Matches (schedule,
// predictions, match preview, Statbotics), Check (scout counts vs TBA, conflicts), Rotation (who
// scouts when, assignment QRs), Event (download the schedule) and Data (backups, test data).
import { recordQrCodes } from '../demoData'
import type { Demo } from '../types'
import { tx } from './helpers'

/** The last played match of the demo event: its six records are "not scanned yet" in the Scan demo. */
const lastPlayed = (ctx: { data: { event: { schedule: { matchNumber: number; played: boolean }[] } } }) =>
  Math.max(...ctx.data.event.schedule.filter((m) => m.played).map((m) => m.matchNumber))

export const scanDemo: Demo = {
  id: 'scan',
  group: 'hubEvent',
  routes: ['/hub/scan'],
  title: tx('Scan', '掃描'),
  summary: tx(
    'The hub laptop reads every scout’s QR code with its webcam (or a handheld scanner) and stores the records.',
    '主控台筆電用網路攝影機（或手持掃描器）讀取每位偵察員的 QR，並儲存紀錄。',
  ),
  chapters: [
    {
      id: 'scan',
      title: tx('Collect scout QR codes', '收集偵察員的 QR'),
      summary: tx('Turn on the camera, scan codes, and read the green, yellow or red message.', '打開相機、掃描 QR，看綠色、黃色或紅色的訊息。'),
      route: '/hub/scan',
      prepare: (seed, ctx) => {
        const last = lastPlayed(ctx)
        seed.idb = { ...seed.idb, 'hub.records': ctx.data.records.filter((r) => r.header.matchNumber < last) }
      },
      steps: [
        {
          text: tx('After each match, the six scouts bring their phones to the hub laptop. This page collects their data.', '每場比賽後，六位偵察員拿手機到主控台筆電。這一頁負責收集他們的資料。'),
        },
        {
          target: { aria: 'cameraOn' },
          do: 'tap',
          text: tx('Tap {t:cameraOn} to use the laptop’s webcam.', '點「{t:cameraOn}」使用筆電的網路攝影機。'),
        },
        {
          target: '[data-guide="demo-camera"]',
          do: 'showQr',
          codes: (ctx) => recordQrCodes(ctx.data.records.filter((r) => r.header.matchNumber === lastPlayed(ctx)).slice(0, 1), ctx.season)[0],
          text: tx('A scout holds up their phone…', '一位偵察員舉起手機…'),
        },
        {
          target: { label: 'scanAdded' },
          text: tx('…green means saved: you see the match, team and scout, so you can check it’s the right one.', '…綠色代表已儲存：會顯示場次、隊號和偵察員，方便確認沒掃錯。'),
        },
        {
          target: '[data-guide="demo-camera"]',
          do: 'showQr',
          codes: (ctx) => recordQrCodes(ctx.data.records.filter((r) => r.header.matchNumber === lastPlayed(ctx)).slice(1, 3), ctx.season).flat(),
          text: tx('Next scouts, one after another. A long code plays as a loop; the hub collects every part by itself.', '下一位接著下一位。長的 QR 會輪播，主控台會自動收齊每一段。'),
        },
        {
          target: '[data-guide="demo-camera"]',
          do: 'showQr',
          codes: (ctx) => recordQrCodes(ctx.data.records.filter((r) => r.header.matchNumber === lastPlayed(ctx)).slice(1, 2), ctx.season)[0],
          text: tx('Scanned the same phone twice? No problem…', '同一支手機掃了兩次？沒關係…'),
        },
        {
          target: { label: 'scanDuplicate' },
          text: tx('…yellow says it’s already saved. Nothing is stored twice.', '…黃色表示已經存過了，不會重複儲存。'),
        },
        {
          target: 'input:not([type="hidden"])',
          text: tx('A handheld scanner types the code into this box. You can also paste a code here and press Enter.', '手持掃描器會把內容打進這個欄位。也可以把 QR 內容貼在這裡再按 Enter。'),
        },
        {
          target: { label: 'conflictsOnScan' },
          text: tx('Red warning: two scouts entered the same team in one match. {t:openCheck} takes you to the fix.', '紅色警告：兩位偵察員在同一場填了同一隊。「{t:openCheck}」會帶你去修正。'),
        },
        {
          on: 'laptop',
          target: 'table thead',
          text: tx('Every stored record is listed below, by match and station.', '所有已儲存的紀錄都列在下面，依場次和站位排序。'),
        },
        {
          on: 'phone',
          target: 'table tbody tr',
          text: tx('Every stored record is listed below (one card each), by match and station.', '所有已儲存的紀錄都列在下面（一筆一張卡片），依場次和站位排序。'),
        },
        {
          target: { aria: 'cameraOff' },
          do: 'tap',
          text: tx('Turn the camera off when you’re done.', '用完就關掉相機。'),
        },
      ],
    },
  ],
}

export const matchesDemo: Demo = {
  id: 'matches',
  group: 'hubEvent',
  routes: ['/hub/matches'],
  title: tx('Matches', '場次'),
  summary: tx(
    'The schedule with results and predicted scores, a 6-robot preview of any match, and Statbotics predictions to compare with ours.',
    '賽程表：實際結果與預測分數、任一場的六台機器人預覽，以及可和我們比較的 Statbotics 預測。',
  ),
  chapters: [
    {
      id: 'schedule',
      title: tx('Read the schedule', '看懂賽程表'),
      summary: tx('Played matches, predictions, ranking points, and our matches.', '已賽場次、預測、排名分數，以及我們的場次。'),
      route: '/hub/matches',
      prepare: (seed) => {
        const idb = { ...seed.idb }
        delete idb['hub.statbotics']
        seed.idb = idb
      },
      steps: [
        {
          target: { label: 'previewTitle' },
          text: tx('At the top: a preview of the next match (ours when we have one). The full schedule is below.', '最上方是下一場比賽的預覽（有我們的場次時優先）。完整賽程在下面。'),
        },
        {
          target: { css: 'button[aria-label^="match "]', nth: 0 },
          text: tx('Each row is one match: number, red and blue alliances, score and win chance. Played matches show a check.', '每一列是一場比賽：場次、紅藍聯盟、分數和勝率。已經打完的場次有打勾。'),
        },
        {
          target: { css: 'button[aria-label^="match "]', nth: -1 },
          text: tx('Matches not played yet show predicted scores in italics, from the scouts’ averages.', '還沒打的場次會用斜體顯示預測分數，根據偵察員記錄的平均值。'),
        },
        {
          target: { label: 'rpLegend' },
          text: tx('Dots and diamonds are ranking points: ● for the win, ◆ for a bonus.', '圓點和菱形是排名分數：● 代表勝場，◆ 代表加分。'),
        },
        {
          target: { label: 'ourMatches' },
          do: 'tap',
          text: tx('{t:ourMatches} hides everything else. Our matches are green.', '「{t:ourMatches}」會隱藏其他場次。我們的場次是綠色的。'),
        },
        {
          target: { css: 'button[aria-label^="match "]', nth: -1 },
          do: 'tap',
          text: tx('Tap a match to preview it…', '點一場比賽來預覽…'),
        },
        {
          target: { label: 'previewTitle' },
          text: tx('…six cards, one per robot: its averages and tags, plus where it usually starts. Red on the left, blue on the right.', '…六張卡片，每台機器人一張：平均數據、標籤和常見起始位置。左紅右藍。'),
        },
        {
          target: { label: 'winChance' },
          text: tx('The predicted score and win chance for each alliance.', '每個聯盟的預測分數和勝率。'),
        },
        {
          target: { label: 'ourMatches' },
          do: 'tap',
          text: tx('Switch it off to see every match again.', '關掉就會再顯示所有場次。'),
        },
      ],
    },
    {
      id: 'statbotics',
      title: tx('Compare with Statbotics', '和 Statbotics 比較'),
      summary: tx('Download Statbotics’ predictions and see who calls winners better.', '下載 Statbotics 的預測，看誰比較會猜贏家。'),
      route: '/hub/matches',
      prepare: (seed) => {
        const idb = { ...seed.idb }
        delete idb['hub.statbotics']
        seed.idb = idb
      },
      steps: [
        {
          target: { label: 'sbFetch' },
          do: 'tap',
          text: tx('With internet, tap {t:sbFetch} to download Statbotics’ predictions for this event.', '有網路時，點「{t:sbFetch}」下載 Statbotics 對這場賽事的預測。'),
        },
        {
          target: { aria: 'sbAccuracyLabel' },
          text: tx('This line counts how many played matches each side called right: our scouting vs Statbotics.', '這行統計已賽場次中各自猜對幾場：我們的偵察 vs Statbotics。'),
        },
        {
          target: { css: 'button[aria-label^="match "]', nth: -1 },
          text: tx('Each match now has an extra SB column with Statbotics’ guess.', '每一場現在多了一欄 SB，是 Statbotics 的預測。'),
        },
        {
          target: { label: 'sbPaste' },
          text: tx('No internet on the hub? Open the Statbotics link on a phone, copy the text, and paste it here.', '主控台沒網路？用手機打開 Statbotics 連結，複製內容後貼到這裡。'),
        },
      ],
    },
  ],
}

export const checkDemo: Demo = {
  id: 'check',
  group: 'hubEvent',
  routes: ['/hub/check'],
  title: tx('Check', '核對'),
  summary: tx(
    'Compares the scouts’ counts with TBA’s official numbers, flags mistakes and missing codes, and fixes conflicts and wrong counts.',
    '把偵察員的計數和 TBA 官方數字比對，標出錯誤和缺少的 QR，並修正衝突和計錯的數字。',
  ),
  chapters: [
    {
      id: 'conflicts',
      title: tx('Fix conflicts', '修正衝突'),
      summary: tx('Two entries for the same team in one match: apply the suggested fix.', '同一場同一隊有兩筆紀錄：套用建議的修正。'),
      route: '/hub/check',
      prepare: (seed) => {
        seed.local = { ...seed.local, 'hub.tbaKey': 'demo-key' }
      },
      steps: [
        {
          target: { label: 'conflictsTitle', exact: true },
          text: tx('Conflicts come first: two QR codes claim the same team in the same match.', '最上面是衝突：兩個 QR 在同一場填了同一隊。'),
        },
        {
          target: { label: 'fixTitle' },
          text: tx('Using TBA’s schedule, the hub suggests what went wrong, e.g. a scout typed the wrong team number.', '主控台會根據 TBA 的賽程推測哪裡出錯，例如偵察員打錯隊號。'),
        },
        {
          target: { label: 'fixTeamButton' },
          do: 'tap',
          text: tx('One tap applies the fix.', '點一下就套用修正。'),
        },
        {
          target: { label: 'disable' },
          text: tx('Or leave a bad entry out of the stats. You can turn it back on later.', '也可以把有問題的紀錄排除在數據外，之後還能再加回來。'),
        },
      ],
    },
    {
      id: 'tba',
      title: tx('Check counts against TBA', '和 TBA 比對計數'),
      summary: tx('Refresh TBA, read mismatches, fix counts, and see which scouts need a refresher.', '更新 TBA、看不一致的地方、修正計數，看哪位偵察員需要複習。'),
      route: '/hub/check',
      prepare: (seed) => {
        seed.local = { ...seed.local, 'hub.tbaKey': 'demo-key' }
      },
      steps: [
        {
          target: { aria: 'refreshTba' },
          do: 'tap',
          text: tx('{t:refreshTba} downloads the official results (needs internet).', '「{t:refreshTba}」會下載官方結果（需要網路）。'),
        },
        {
          target: { label: 'statusMismatch' },
          text: tx('Each alliance’s scouted totals are compared with TBA’s. Red rows are off by more than the allowed difference.', '每個聯盟的偵察總數會和 TBA 比對。紅色的列代表差距超過允許範圍。'),
        },
        {
          target: { label: 'statusOk' },
          do: 'tap',
          text: tx('These buttons show or hide each kind of row. Hide the OK ones to focus on problems.', '這些按鈕可以顯示或隱藏各類的列。把 OK 的藏起來，專心看問題。'),
        },
        {
          target: { label: 'tolerance' },
          text: tx('{t:tolerance}: how far off counts can be before a row turns red.', '「{t:tolerance}」：計數差多少以內不會變紅。'),
        },
        {
          target: { label: 'fixCounts' },
          do: 'tap',
          text: tx('After watching the match video, {t:fixCounts} lets you correct the robot that was counted wrong.', '看完比賽影片後，用「{t:fixCounts}」修正計錯的那台機器人。'),
        },
        {
          target: { label: 'scoutedVsTba' },
          text: tx('The totals update as you type. Save changes the scout’s record; here we just look and cancel.', '輸入時總數會即時更新。儲存會修改偵察員的紀錄；這裡只看看就取消。'),
        },
        {
          target: { label: 'cancel', within: '[role="dialog"]' },
          do: 'tap',
          text: tx('Cancel.', '取消。'),
        },
        {
          target: { label: 'scoutsTab', exact: true },
          do: 'tap',
          text: tx('The {t:scoutsTab} tab counts flagged alliances per scout: who might need a refresher.', '「{t:scoutsTab}」分頁統計每位偵察員被標記的次數：看誰需要複習。'),
        },
      ],
    },
  ],
}

export const rotationDemo: Demo = {
  id: 'rotation',
  group: 'hubEvent',
  routes: ['/hub/rotation'],
  title: tx('Rotation', '輪班'),
  summary: tx('Builds who scouts which robot in every match from the schedule and the roster, with a printable plan and one assignment QR per scout.', '依賽程和名單排出每場誰看哪台機器人，可列印班表，每位偵察員有自己的分配 QR。'),
  chapters: [
    {
      id: 'rotation',
      title: tx('Plan the shifts', '安排班次'),
      summary: tx('Read the shift plan and hand out assignment QR codes.', '看班表並發出分配 QR。'),
      route: '/hub/rotation',
      steps: [
        {
          text: tx('The rotation is made automatically from the event schedule and the scout roster (Settings).', '輪班表會根據賽程和偵察員名單（設定頁）自動產生。'),
        },
        {
          target: { label: 'assignmentQr' },
          text: tx('Each scout scans their own assignment QR once, on the Scout page.', '每位偵察員在「偵察員」頁掃一次自己的分配 QR。'),
        },
        {
          target: 'select',
          do: 'select',
          value: (ctx) => ctx.data.roster[2],
          text: tx('Pick the scout standing in front of you, and their code appears.', '選擇站在你面前的偵察員，就會顯示他的 QR。'),
        },
        {
          target: { label: 'assignedTo' },
          text: tx('It shows how many matches they have, so they know their shifts.', '上面會顯示他被分配幾場，方便他知道自己的班次。'),
        },
        {
          target: { label: 'shiftN', nth: 0 },
          text: tx('Matches are split into shifts of about an hour. Six scouts work each shift, the others rest.', '比賽分成大約一小時一班。每班六位偵察員，其他人休息。'),
        },
        {
          target: 'table tbody tr',
          text: tx('Each row says who watches which station. Scouts see different robots across matches.', '每一列寫著誰負責哪個站位。偵察員在不同場次會看到不同機器人。'),
        },
        {
          target: { aria: 'print' },
          text: tx('{t:print} gives a paper copy to post near the stands.', '「{t:print}」可以印出紙本貼在看台附近。'),
        },
      ],
    },
  ],
}

export const eventDemo: Demo = {
  id: 'event',
  group: 'hubEvent',
  routes: ['/hub/event'],
  title: tx('Event', '賽事'),
  summary: tx('Downloads the event’s teams, schedule and official results from TBA (or takes a pasted schedule when there’s no internet).', '從 TBA 下載賽事的隊伍、賽程和官方結果（沒網路時可貼上賽程）。'),
  chapters: [
    {
      id: 'download',
      title: tx('Download the event', '下載賽事資料'),
      summary: tx('Enter the event key and TBA key, then download.', '輸入賽事代碼和 TBA 金鑰，然後下載。'),
      route: '/hub/event',
      prepare: (seed) => {
        const idb = { ...seed.idb }
        delete idb['hub.event']
        seed.idb = idb
      },
      steps: [
        {
          target: { label: 'noEvent' },
          text: tx('Before an event, the hub has no schedule yet.', '賽事開始前，主控台還沒有賽程。'),
        },
        {
          target: { label: 'eventKey' },
          do: 'type',
          value: (ctx) => ctx.data.event.eventKey,
          text: tx('Type the event key from thebluealliance.com (year + event code).', '輸入 thebluealliance.com 上的賽事代碼（年份＋賽事代號）。'),
        },
        {
          target: { label: 'tbaKey' },
          do: 'type',
          value: 'demo-key-1234',
          text: tx('Paste your TBA read key (from your TBA account page). The laptop remembers it.', '貼上你的 TBA 讀取金鑰（在 TBA 帳號頁取得）。筆電會記住它。'),
        },
        {
          target: { label: 'download' },
          do: 'tap',
          text: tx('Tap {t:download}. The hub needs internet for this, e.g. a phone’s USB tether.', '點「{t:download}」。這一步需要網路，例如用手機 USB 分享網路。'),
        },
        {
          target: { label: 'teams', exact: true },
          pause: 600,
          text: tx('Done: matches and teams are saved on the laptop and work offline from now on.', '完成：場次和隊伍都存在筆電上，之後離線也能用。'),
        },
        {
          target: { label: 'pasteSchedule' },
          text: tx('No internet at all? Type or paste the schedule here, one line per match, then {t:usePasted}.', '完全沒網路？在這裡輸入或貼上賽程，一行一場，再點「{t:usePasted}」。'),
        },
      ],
    },
  ],
}

export const dataDemo: Demo = {
  id: 'data',
  group: 'hubEvent',
  routes: ['/hub/data'],
  title: tx('Data', '資料'),
  summary: tx('Backups and exports (CSV), restoring from a backup, wiping the hub after an event, and test data for practice.', '備份與匯出（CSV）、從備份還原、賽後清空主控台，以及練習用的測試資料。'),
  chapters: [
    {
      id: 'backup',
      title: tx('Back up and restore', '備份與還原'),
      summary: tx('Download backups, restore on another laptop, and clear the hub.', '下載備份、在另一台筆電還原、清空主控台。'),
      route: '/hub/data',
      steps: [
        {
          target: { label: 'exportRecords' },
          do: 'tap',
          text: tx('Download a backup CSV often (e.g. every few matches) and copy it to a USB stick. (In this demo nothing is really saved.)', '經常下載備份 CSV（例如每幾場一次）並複製到隨身碟。（示範中不會真的存檔。）'),
        },
        {
          target: { label: 'exportStats' },
          text: tx('The team stats CSV opens in Excel or Google Sheets for your own analysis.', '隊伍數據 CSV 可以用 Excel 或 Google 試算表開啟，自己做分析。'),
        },
        {
          target: { label: 'importBackup', nth: 0 },
          text: tx('Laptop died? Restore a backup CSV on another laptop: records are merged, nothing is duplicated.', '筆電壞了？在另一台筆電還原備份 CSV：紀錄會合併，不會重複。'),
        },
        {
          target: { label: 'clearAll' },
          do: 'tap',
          text: tx('After the event, {t:clearAll} empties the hub. It asks first…', '賽事結束後，「{t:clearAll}」會清空主控台。它會先確認…'),
        },
        {
          target: { label: 'cancel', within: '[role="alertdialog"]' },
          do: 'tap',
          text: tx('…download a backup before you confirm. Here we cancel.', '…確認前先下載備份。這裡我們按取消。'),
        },
      ],
    },
    {
      id: 'testdata',
      title: tx('Practice with test data', '用測試資料練習'),
      summary: tx('Fill the hub with made-up records to try every page before an event.', '用虛構紀錄填滿主控台，賽前就能試用每一頁。'),
      route: '/hub/data',
      steps: [
        {
          target: { label: 'testDataTitle', exact: true },
          text: tx('Test data fills the hub with made-up scout records for an imported past event, to practise before real scouting.', '測試資料會為匯入的過去賽事產生虛構的偵察紀錄，讓你在正式偵察前練習。'),
        },
        {
          target: { label: 'testDataPlayedUpTo' },
          text: tx('Pretend the event stopped partway, so later matches show predictions.', '假裝賽事只打到某一場，之後的場次就會顯示預測。'),
        },
        {
          target: { label: 'testDataGenerate' },
          text: tx('It replaces the hub’s records, so use it only on a practice laptop or before the event.', '它會取代主控台上的紀錄，只在練習用筆電或賽前使用。'),
        },
      ],
    },
  ],
}
