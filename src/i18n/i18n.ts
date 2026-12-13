// Front-end: UI translations (English + Traditional Chinese) and the {placeholder} filler.
// Game field names come from the season config and stay in English on purpose.

export type Lang = 'en' | 'zh-TW'

const en = {
  appTitle: '6083 Scouting',
  language: '中文',
  scout: 'Scout',
  hub: 'Hub',
  scoutName: 'Your name',
  pickName: 'Pick your name',
  matchNumber: 'Match number',
  matchN: 'Match {n}',
  station: 'Station',
  teamNumber: 'Team number',
  practice: 'Practice / override',
  start: 'Start match',
  noShow: 'No-show',
  undo: 'Undo',
  redo: 'Redo',
  incap: 'Incap',
  incapOn: 'Incap ON - tap to end',
  next: 'Next',
  back: 'Back',
  endgame: 'Endgame result',
  tags: 'Tags',
  notes: 'Notes',
  yes: 'Yes',
  no: 'No',
  finish: 'Finish & make QR',
  showQr: 'Show this QR to the hub',
  frameN: 'Code {i} of {n}',
  newMatch: 'Next match',
  pastQrs: 'Past QR codes',
  hold: 'hold',
  summary: 'Summary',
  confirmFinish: 'Check the summary, then make the QR.',
}

export type MessageKey = keyof typeof en

const zhTW: Record<MessageKey, string> = {
  appTitle: '6083 偵察',
  language: 'English',
  scout: '偵察員',
  hub: '主控台',
  scoutName: '你的名字',
  pickName: '選擇你的名字',
  matchNumber: '場次',
  matchN: '第 {n} 場',
  station: '站位',
  teamNumber: '隊伍編號',
  practice: '練習 / 手動模式',
  start: '開始比賽',
  noShow: '未上場',
  undo: '復原',
  redo: '重做',
  incap: '故障',
  incapOn: '故障中－點擊結束',
  next: '下一步',
  back: '上一步',
  endgame: '終局結果',
  tags: '標籤',
  notes: '備註',
  yes: '是',
  no: '否',
  finish: '完成並產生 QR',
  showQr: '請把這個 QR 給主控台掃描',
  frameN: '第 {i} / {n} 個',
  newMatch: '下一場',
  pastQrs: '過去的 QR',
  hold: '按住',
  summary: '摘要',
  confirmFinish: '確認摘要後再產生 QR。',
}

export const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, 'zh-TW': zhTW }

export function translate(lang: Lang, key: MessageKey, vars: Record<string, string | number> = {}): string {
  const text = dictionaries[lang][key] ?? dictionaries.en[key]
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
}
