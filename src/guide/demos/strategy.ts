// Guide demo scripts: the hub's strategy pages. Teams (stats table, snapshot QR), Team (one team's
// details, notes, per-match charts), Pick list (weights, own order, tiers, do-not-pick, alliance
// selection), Our matches (partner check), Tags (filter teams by scout tags) and Rankings.
import type { Demo } from '../types'
import { secondPhase, topScorer, tx } from './helpers'

export const teamsDemo: Demo = {
  id: 'teams',
  group: 'strategy',
  routes: ['/hub/teams', '/hub/team'],
  title: tx('Teams', '隊伍'),
  summary: tx(
    'Every team’s numbers in one sortable table, and a page per team with notes, ranks and a chart of each match.',
    '所有隊伍的數據集中在一張可排序的表，每隊也有自己的頁面：備註、排名和每場比賽的圖表。',
  ),
  chapters: [
    {
      id: 'table',
      title: tx('Compare all teams', '比較所有隊伍'),
      summary: tx('Sort, switch average / median / max, last 4 matches, and share a snapshot.', '排序、切換平均／中位數／最高、只看最近 4 場，以及分享快照。'),
      route: '/hub/teams',
      steps: [
        {
          on: 'laptop',
          target: 'table thead',
          text: tx('One row per team, one column per number the scouts record. Points are worked out from the season’s scoring.', '每隊一列，每個偵察項目一欄。得分是依照本季的計分規則算出來的。'),
        },
        {
          on: 'laptop',
          target: (ctx) => ({ text: `${secondPhase(ctx.season).label} pts`, within: 'thead', exact: true }),
          do: 'tap',
          text: tx('Tap a column name to sort by it. Tap again to flip.', '點欄位名稱排序，再點一次反向。'),
        },
        // Phone: one card per team, sorted with the menu above them.
        {
          on: 'phone',
          target: 'table tbody tr',
          text: tx('One card per team with each number the scouts record. Points are worked out from the season’s scoring.', '每隊一張卡片，列出每個偵察項目。得分是依照本季的計分規則算出來的。'),
        },
        {
          on: 'phone',
          target: '[data-guide-stage] .chakra-native-select__root',
          do: 'select',
          value: (ctx) => `points.${secondPhase(ctx.season).id}`,
          text: tx('Pick a number here to sort by it; the arrow next to it flips the order.', '在這裡選一個項目排序，旁邊的箭頭可以反向。'),
        },
        {
          target: { label: 'median', exact: true },
          do: 'tap',
          text: tx('Average, median or max: median ignores one freak match, max shows what a team can do on its best day.', '平均、中位數或最高：中位數不受單場異常影響，最高看出一隊的最佳表現。'),
        },
        {
          target: { label: 'last4' },
          do: 'tap',
          text: tx('{t:last4}: how teams play now, not at the start of the event.', '「{t:last4}」：看各隊現在的表現，而不是賽事一開始的。'),
        },
        {
          target: { label: 'includePractice' },
          text: tx('Practice matches are left out unless you switch this on.', '練習賽預設不算進來，打開這個才會包含。'),
        },
        {
          target: { aria: 'showSnapshotQr' },
          do: 'tap',
          text: tx('{t:showSnapshotQr} puts these numbers on teammates’ phones: they scan it on their Snapshot page.', '「{t:showSnapshotQr}」可以把這些數據傳到隊員手機：他們在「數據快照」頁掃描。'),
        },
        {
          target: { label: 'close', within: '[role="dialog"]' },
          do: 'tap',
          text: tx('Close it when everyone has scanned.', '大家都掃好就關掉。'),
        },
        {
          target: { css: 'tbody a[href^="#/hub/team"]', nth: 0 },
          do: 'tap',
          text: tx('Tap a team number to open its page.', '點隊號打開該隊的頁面。'),
        },
        {
          target: 'h1',
          text: tx('That’s the team page; the next chapter shows it in detail.', '這就是隊伍頁面，下一章會詳細介紹。'),
        },
      ],
    },
    {
      id: 'team',
      title: tx('One team in detail', '單一隊伍詳情'),
      summary: tx('Ranks, last-4 view, hub notes, per-match charts, and stepping through teams.', '排名、最近 4 場、主控台備註、每場圖表，以及逐隊瀏覽。'),
      route: '/hub/team',
      params: (ctx) => `n=${ctx.ourTeam}`,
      // Make sure our team has a couple of scout notes to show at the bottom.
      prepare: (seed, ctx) => {
        const notes = ['Fast cycles, smooth driver', 'Slow intake in the first match']
        let i = 0
        seed.idb = {
          ...seed.idb,
          'hub.records': ctx.data.records.map((r) => (r.header.teamNumber === ctx.ourTeam && i < notes.length ? { ...r, notes: notes[i++] } : r)),
        }
      },
      steps: [
        {
          target: { label: 'toL4m' },
          text: tx('One team on one page. The green button switches everything to the last 4 matches.', '一隊一頁。綠色按鈕會把所有數據切換成最近 4 場。'),
        },
        {
          target: { css: 'button[aria-pressed]', nth: 0 },
          do: 'tap',
          text: tx('On…', '打開…'),
        },
        {
          target: { css: 'button[aria-pressed]', nth: 0 },
          do: 'tap',
          text: tx('…and off again.', '…再關掉。'),
        },
        {
          target: { aria: 'editNotes' },
          do: 'tap',
          text: tx('Notes from the pits or the drive team go here. Tap to edit.', '來自維修區或駕駛隊的備註寫在這裡，點一下就能編輯。'),
        },
        {
          target: { aria: 'notes' },
          do: 'type',
          value: 'Strong auto. Ask pits about the intake.',
          text: tx('Type the note…', '輸入備註…'),
        },
        {
          target: { label: 'save', exact: true },
          do: 'tap',
          text: tx('…and save. It is kept on the hub and in the backup.', '…然後儲存。它會存在主控台和備份裡。'),
        },
        {
          target: { label: 'pickability' },
          text: tx('Each section lists a number with the team’s rank beside it (1 = best at the event).', '每個區塊列出數據，旁邊是該隊的名次（1 = 全場最好）。'),
        },
        {
          target: (ctx) => ({ text: topScorer(ctx.season, secondPhase(ctx.season).id).label, within: 'tbody', exact: true }),
          do: 'tap',
          text: tx('Tap any row to see it match by match.', '點任一列就能看到每一場的數字。'),
        },
        {
          target: { label: 'tapBarHint' },
          text: tx('One bar per match. Tap a bar to pick that match and jump to it in the schedule.', '每場一根長條。點長條可以選那一場並跳到賽程。'),
        },
        {
          target: { label: 'split', exact: true },
          do: 'tap',
          text: tx('{t:split} breaks the bars into parts of the match.', '「{t:split}」會把長條依比賽階段分開。'),
        },
        {
          target: { aria: 'addTeam' },
          text: tx('{t:addTeam} puts up to 4 teams side by side on the same chart.', '「{t:addTeam}」可以把最多 4 隊放在同一張圖比較。'),
        },
        {
          target: { label: 'scoutNotes' },
          text: tx('At the bottom: the scouts’ tags and notes for this team, match by match.', '最下面是偵察員給這隊的標籤和備註，按場次排列。'),
          pause: 400,
        },
        {
          target: { aria: 'nextTeam' },
          do: 'tap',
          text: tx('The arrows at the top step to the next team, in team-number order: a quick way to spot odd numbers.', '上方的箭頭會依隊號跳到下一隊：快速找出奇怪數字的好方法。'),
        },
      ],
    },
  ],
}

export const picklistDemo: Demo = {
  id: 'picklist',
  group: 'strategy',
  routes: ['/hub/picklist'],
  title: tx('Pick list', '選隊'),
  summary: tx(
    'Ranks teams by a weighted score, lets you set your own order with tiers and a do-not-pick list, and tracks picks during alliance selection.',
    '依加權分數排名隊伍，可自訂順序、分層和不選名單，並在聯盟選擇時追蹤已被選走的隊伍。',
  ),
  chapters: [
    {
      id: 'order',
      title: tx('Build the list', '建立名單'),
      summary: tx('Weights, your own order, tiers and do-not-pick.', '權重、自訂順序、分層和不選名單。'),
      route: '/hub/picklist',
      steps: [
        {
          target: { label: 'weights', exact: true },
          text: tx('Each team gets a pick score: its averages times these weights, added up. Change a weight to say what matters to you.', '每隊有一個選隊分數：各項平均乘上權重後相加。調整權重來表達你們重視什麼。'),
        },
        {
          target: { css: '[data-scope="number-input"] input', nth: 0 },
          do: 'type',
          value: '2',
          text: tx('Here auto counts double now. The ranking updates right away.', '這裡把自動階段改成兩倍，排名馬上更新。'),
        },
        {
          target: { css: '[data-testid^="pick-"]', nth: 0 },
          text: tx('Your list. Rows start in pick-score order…', '這是你的名單，一開始依選隊分數排序…'),
        },
        {
          target: { css: '[data-testid^="pick-"]', nth: 4 },
          do: 'drag',
          to: { css: '[data-testid^="pick-"]', nth: 1 },
          text: tx('…but you know better: drag a team to where you want it.', '…但你們更清楚：把隊伍拖到想要的位置。'),
        },
        {
          target: { aria: 'moveUp', nth: 2 },
          do: 'tap',
          text: tx('The arrows move a team one place, handy on a touchpad.', '箭頭一次移動一格，用觸控板時很方便。'),
        },
        {
          target: { aria: 'dividerName' },
          do: 'type',
          value: '2nd pick',
          text: tx('Split the list into tiers: name a divider…', '把名單分層：替分隔線命名…'),
        },
        {
          target: { aria: 'addDivider' },
          do: 'tap',
          text: tx('…and add it. It appears at the top; drag it down to where the tier starts.', '…加進去。它會出現在最上面，再拖到該層開始的位置。'),
        },
        {
          target: { css: '[data-testid^="divider-"]', nth: 0 },
          do: 'drag',
          to: { css: '[data-testid^="pick-"]', nth: 6 },
          text: tx('Drag the divider down.', '把分隔線往下拖。'),
        },
      ],
    },
    {
      id: 'dnp',
      title: tx('Do not pick', '不選名單'),
      summary: tx('Move a team to the do-not-pick list and back.', '把隊伍移到不選名單，再移回來。'),
      route: '/hub/picklist',
      steps: [
        {
          target: { css: '[aria-label^="⋯ "]', nth: 2 },
          do: 'tap',
          text: tx('The ⋯ menu on a row…', '每列的 ⋯ 選單…'),
        },
        {
          target: { label: 'markDnp', within: '[role="menu"]' },
          do: 'tap',
          text: tx('…{t:markDnp} takes the team off the list.', '…「{t:markDnp}」會把隊伍移出名單。'),
        },
        {
          target: { label: 'dnpList' },
          do: 'tap',
          text: tx('It waits in the {t:dnpList} at the bottom, so it can’t slip back in by accident.', '它會留在下方的「{t:dnpList}」，不會不小心又排回去。'),
        },
        {
          target: { aria: 'sendBack' },
          do: 'tap',
          text: tx('{t:sendBack} returns it to the end of the list.', '「{t:sendBack}」會把它放回名單最後面。'),
        },
      ],
    },
    {
      id: 'selection',
      title: tx('Alliance selection', '聯盟選擇'),
      summary: tx('Lock the order, then tick teams off as they get picked.', '鎖定順序，然後勾掉被選走的隊伍。'),
      route: '/hub/picklist',
      steps: [
        {
          target: { aria: 'lockOrder' },
          do: 'tap',
          text: tx('Before alliance selection, {t:lockOrder}: the order is saved so you can see what changes later.', '聯盟選擇前先「{t:lockOrder}」：會記下這個順序，之後能看出變動。'),
        },
        {
          target: { label: 'allianceSelection', exact: true },
          do: 'tap',
          text: tx('Switch to {t:allianceSelection}.', '切換到「{t:allianceSelection}」。'),
        },
        {
          target: { aria: 'picked', nth: 0 },
          do: 'tap',
          text: tx('As teams are picked on the field, tick them: they turn red and are struck through.', '場上的隊伍被選走時就勾起來：它會變紅並劃掉。'),
        },
        {
          target: { aria: 'picked', nth: 2 },
          do: 'tap',
          text: tx('The first team still on your list is your best choice right now.', '名單上第一個還沒被選走的隊伍，就是你現在的最佳選擇。'),
        },
        {
          target: { label: 'changeCol', exact: true },
          text: tx('{t:changeCol} shows how far each team moved since you locked the order.', '「{t:changeCol}」顯示鎖定後每隊移動了幾名。'),
        },
      ],
    },
  ],
}

export const partnersDemo: Demo = {
  id: 'partners',
  group: 'strategy',
  routes: ['/hub/partners'],
  title: tx('Our matches', '我們的場次'),
  summary: tx('Our upcoming matches with partners and opponents, and what to know about each team: breakdowns, no-shows, incaps and endgame.', '我們接下來的場次、隊友和對手，以及每隊需要注意的事：故障、未上場、停擺和終局。'),
  chapters: [
    {
      id: 'partners',
      title: tx('Check partners and opponents', '查看隊友和對手'),
      summary: tx('Read the match list, then open a team’s reliability notes.', '看場次列表，再打開某隊的可靠度紀錄。'),
      route: '/hub/partners',
      steps: [
        {
          target: { label: 'matchesWith' },
          text: tx('Each of our next matches: partners in green, opponents in red.', '我們接下來的每一場：綠色是隊友，紅色是對手。'),
        },
        {
          target: { label: 'teamList', exact: true },
          text: tx('Below, every team we meet, once.', '下面列出我們會遇到的每一隊（不重複）。'),
        },
        {
          target: { css: '[aria-expanded][aria-label]', nth: 0 },
          do: 'tap',
          text: tx('Tap a team to open it…', '點一隊展開…'),
        },
        {
          target: { label: 'matchesTogether' },
          text: tx('…broken parts, no-shows, incap time and endgame results per match, and when we play with or against them. Good to bring to their pit.', '…每場的故障、未上場、停擺時間和終局結果，以及我們何時和他們同隊或對戰。去他們的維修區時很好用。'),
        },
        {
          target: { aria: 'printPage' },
          text: tx('{t:printPage} makes a paper copy for the drive team.', '「{t:printPage}」可以印給駕駛隊。'),
        },
      ],
    },
  ],
}

export const tagsDemo: Demo = {
  id: 'tags',
  group: 'strategy',
  routes: ['/hub/tags'],
  title: tx('Tags', '標籤'),
  summary: tx('Every team’s scout tags as coloured counts. Filter and sort teams by tags, and move teams on the pick list from here.', '每隊的偵察標籤以彩色次數顯示。可依標籤篩選和排序，也能直接在這裡調整選隊名單。'),
  chapters: [
    {
      id: 'tags',
      title: tx('Find teams by tags', '用標籤找隊伍'),
      summary: tx('Read tag counts, filter by tags, and use the pick list menu.', '看標籤次數、用標籤篩選，以及使用選隊名單選單。'),
      route: '/hub/tags',
      steps: [
        {
          target: { css: '[aria-label^="team "]', nth: 0 },
          text: tx('One card per team. Each chip is a tag and how many matches it got: for 1-4 ratings, red is poor and green is great.', '每隊一張卡。每個標籤顯示出現的次數：1-4 評分中紅色是差、綠色是很好。'),
        },
        {
          target: { css: '[aria-label^="team "] button[aria-label*=": "]', nth: 0 },
          do: 'tap',
          text: tx('Tap a chip to see which matches it came from.', '點標籤看它來自哪幾場。'),
        },
        {
          target: { label: 'filterAndSearch' },
          text: tx('The {t:filterAndSearch} panel at the top narrows the list. Tapping its title folds it away.', '最上方的「{t:filterAndSearch}」可以縮小清單範圍，點標題可以收起來。'),
        },
        {
          target: { label: 'addTags' },
          do: 'tap',
          text: tx('Add tags to filter by…', '加入要篩選的標籤…'),
        },
        {
          target: { css: '[role="dialog"] button', nth: 4 },
          do: 'tap',
          text: tx('…tap the ones you want…', '…點選想要的標籤…'),
        },
        {
          target: { label: 'done', within: '[role="dialog"]' },
          do: 'tap',
          text: tx('…and {t:done}. Only teams with those tags are left.', '…再按「{t:done}」。只會留下有這些標籤的隊伍。'),
        },
        {
          target: { aria: 'matchAll' },
          text: tx('With several tags: all of them (&) or any of them (or).', '有多個標籤時：全部符合（&）或任一符合（or）。'),
        },
        {
          target: { label: 'clearOptions' },
          do: 'tap',
          text: tx('{t:clearOptions} shows every team again.', '「{t:clearOptions}」會再顯示所有隊伍。'),
        },
        {
          target: { aria: 'pickMenuFor', nth: 0 },
          do: 'tap',
          text: tx('Each team’s pick list button shows its place. Its menu moves it on the pick list…', '每隊的選隊按鈕顯示它在名單上的名次。選單可以調整它在名單上的位置…'),
        },
        {
          target: { label: 'pickToTop', within: '[role="menu"]' },
          do: 'tap',
          text: tx('…for example straight to the top.', '…例如直接移到最上面。'),
        },
      ],
    },
  ],
}

export const rankingsDemo: Demo = {
  id: 'rankings',
  group: 'strategy',
  routes: ['/hub/rankings'],
  title: tx('Rankings', '排名'),
  summary: tx('Current rankings from played matches, and predicted final rankings using the scouting data.', '依已賽場次的目前排名，以及用偵察數據預測的最終排名。'),
  chapters: [
    {
      id: 'rankings',
      title: tx('Current and predicted ranks', '目前與預測排名'),
      summary: tx('Read the ranking table and the prediction.', '看排名表和預測。'),
      route: '/hub/rankings',
      steps: [
        {
          target: 'table thead',
          text: tx('Ranked by mean ranking points per match, like the official rankings. Our team is highlighted.', '依每場平均排名分數排序，和官方排名一樣。我們的隊伍會標示出來。'),
        },
        {
          target: { label: 'rankTieHint' },
          text: tx('Ties are broken by average alliance score, then total RP.', '同分時依聯盟平均得分，再依總排名分數決定。'),
        },
        {
          target: { label: 'predictedRankings', exact: true },
          do: 'tap',
          text: tx('{t:predictedRankings} adds the RP each team is expected to earn in the matches left.', '「{t:predictedRankings}」會加上每隊在剩下場次預計拿到的排名分數。'),
        },
        {
          target: 'table thead',
          text: tx('Useful for guessing who will be an alliance captain before selection.', '可以在聯盟選擇前猜誰會是聯盟隊長。'),
        },
      ],
    },
  ],
}
