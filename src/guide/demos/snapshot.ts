// Guide demo script: the Snapshot page (any teammate's phone, e.g. the drive coach). Scans the
// hub's snapshot QR and shows the team table and our next matches, with no internet needed.
import { statColumns } from '../../core/stats'
import { snapshotQrCodes } from '../demoData'
import type { Demo } from '../types'
import { tx } from './helpers'

export const snapshotDemo: Demo = {
  id: 'snapshot',
  group: 'scoutPhone',
  routes: ['/snapshot'],
  title: tx('Snapshot', '數據快照'),
  summary: tx(
    'Puts the hub’s numbers on any teammate’s phone (drive coach, strategy) by scanning one QR code. No internet needed.',
    '掃一個 QR，就能把主控台的數據放到任何隊員的手機上（駕駛教練、策略組），不需要網路。',
  ),
  chapters: [
    {
      id: 'scan',
      title: tx('Get the hub’s numbers', '取得主控台的數據'),
      summary: tx('Scan the snapshot QR, read our next matches and the team table.', '掃描快照 QR，查看我們接下來的場次和隊伍數據表。'),
      route: '/snapshot',
      steps: [
        {
          text: tx(
            'Snapshot is a read-only copy of the hub’s data for any phone, for example the drive coach before a match.',
            '「數據快照」是主控台數據的唯讀副本，任何手機都能看，例如比賽前的駕駛教練。',
          ),
        },
        {
          target: { label: 'noSnapshot' },
          text: tx('A phone starts with no snapshot.', '手機一開始沒有任何快照。'),
        },
        {
          target: { aria: 'scanSnapshot' },
          do: 'tap',
          text: tx('Tap {t:scanSnapshot}.', '點「{t:scanSnapshot}」。'),
        },
        {
          target: '[data-guide="demo-camera"]',
          do: 'showQr',
          codes: (ctx) => snapshotQrCodes(ctx.data, ctx.season, ctx.ourTeam),
          text: tx('Point the camera at the Snapshot QR on the hub’s Teams page. Bigger snapshots play as a loop of codes.', '把相機對準主控台「隊伍」頁上的快照 QR。資料多時會輪播好幾個 QR。'),
        },
        {
          target: { label: 'ourUpcoming' },
          text: tx('Our next matches, with each alliance’s expected points (the sum of its teams’ averages).', '我們接下來的場次，以及每個聯盟的預估得分（三隊平均得分相加）。'),
        },
        {
          on: 'laptop',
          target: 'table thead',
          text: tx('Below is every team’s average for each number the scouts record.', '下面是每一隊在偵察員記錄的各項目的平均。'),
        },
        {
          on: 'laptop',
          target: (ctx) => ({ text: statColumns(ctx.season)[1]?.label ?? 'Points', within: 'thead', exact: true }),
          do: 'tap',
          text: tx('Tap a column name to sort by it…', '點欄位名稱可以依它排序…'),
        },
        {
          on: 'laptop',
          target: (ctx) => ({ text: statColumns(ctx.season)[1]?.label ?? 'Points', within: 'thead', exact: true }),
          do: 'tap',
          text: tx('…tap again to flip the order.', '…再點一次反向排序。'),
        },
        // Phone: the table becomes one card per team, sorted with a menu above them.
        {
          on: 'phone',
          target: 'table tbody tr',
          text: tx('Below, one card per team with its average for each number the scouts record.', '下面每一隊一張卡片，列出偵察員記錄的各項目平均。'),
        },
        {
          on: 'phone',
          target: '[data-guide-stage] .chakra-native-select__root',
          do: 'select',
          value: (ctx) => statColumns(ctx.season)[1]?.key ?? 'points.total',
          text: tx('Pick a number here to sort the teams by it…', '在這裡選一個項目，隊伍會依它排序…'),
        },
        {
          on: 'phone',
          target: '[data-guide-stage] .chakra-native-select__root + button',
          do: 'tap',
          text: tx('…and tap the arrow to flip the order.', '…點箭頭可以反向排序。'),
        },
        {
          target: 'h1, h2',
          text: tx('The line under the title shows when the snapshot was made. Scan a new one for fresher numbers.', '標題下方顯示快照的產生時間。想要更新的數據就再掃一次。'),
        },
      ],
    },
  ],
}
