// Guide demo script: the Settings page. The scout roster (how many scouts, their names) is set
// per device; the hub uses it for the rotation and phones for the pick-your-name list.
import type { Demo } from '../types'
import { tx } from './helpers'

export const settingsDemo: Demo = {
  id: 'settings',
  group: 'scoutPhone',
  routes: ['/settings'],
  title: tx('Settings', '設定'),
  summary: tx('The scout roster: how many scouts you have and their names. Saved on each device only.', '偵察員名單：有幾位偵察員和他們的名字。只存在各自的裝置上。'),
  chapters: [
    {
      id: 'roster',
      title: tx('Change the scout roster', '修改偵察員名單'),
      summary: tx('Add a scout, rename one, save, or go back to the default list.', '新增、改名、儲存，或恢復預設名單。'),
      route: '/settings',
      steps: [
        {
          text: tx('Settings are saved on this device only. Set the roster on the hub laptop: the rotation uses it.', '設定只存在這台裝置上。請在主控台筆電上設定名單：輪班表會用它。'),
        },
        {
          target: { label: 'scoutCount' },
          text: tx('Six scouts watch each match (one per robot). Extra scouts rest in turns.', '每場有六位偵察員（一人看一台機器人），多的人輪流休息。'),
        },
        {
          target: { label: 'scoutCount' },
          do: 'type',
          value: '9',
          text: tx('A new scout joined: change the number…', '有新偵察員加入：改變人數…'),
        },
        {
          target: { css: 'input[maxlength="24"]', nth: -1 },
          do: 'type',
          value: 'Ivy',
          text: tx('…and a new name box appears. Type their name.', '…會多出一個名字欄位，輸入他的名字。'),
        },
        {
          target: { css: 'input[maxlength="24"]', nth: 1 },
          do: 'type',
          value: 'Benny',
          text: tx('Fix a name the same way: just type over it.', '改名也一樣，直接改字就好。'),
        },
        {
          target: { label: 'save', exact: true },
          do: 'tap',
          text: tx('Tap {t:save}. Two scouts with the same name, or blank names, can’t be saved.', '點「{t:save}」。名字重複或空白時無法儲存。'),
        },
        {
          target: { label: 'resetDefault' },
          text: tx('{t:resetDefault} brings back the list from the team’s config file.', '「{t:resetDefault}」會換回隊伍設定檔裡的名單。'),
        },
      ],
    },
  ],
}
