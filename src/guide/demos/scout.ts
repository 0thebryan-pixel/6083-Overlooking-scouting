// Guide demo script: the Scout page (scout phones). Four chapters follow one match from start to
// finish: scan the assignment, set the start position, log the match, then tags and the QR.
// Buttons and tags are taken from the season file, so this keeps working after kickoff; only the
// wording may need a touch-up for the new game.
import { SEASON } from '../../config/team'
import type { MessageKey } from '../../i18n/i18n'
import type { Demo } from '../types'
import { assignmentQrCodes } from '../demoData'
import { bestEndgame, boolTag, demoScout, firstPhase, holdAction, levelTag, noPointAction, playedMatchEvents, secondPhase, topScorer, tx, withSession } from './helpers'

export const scoutDemo: Demo = {
  id: 'scout',
  group: 'scoutPhone',
  routes: ['/scout'],
  title: tx('Scout', '偵察員'),
  summary: tx(
    'What scouts use on their phones: log everything one robot does during a match, tag it afterwards, then show a QR code to the hub.',
    '偵察員在手機上用的頁面：記錄一台機器人在比賽中做的每件事，賽後加上標籤，再把 QR 給主控台掃描。',
  ),
  chapters: [
    {
      id: 'assignment',
      title: tx('Scan your assignment', '掃描你的分配'),
      summary: tx('Scan the hub’s QR once, and every match fills in by itself.', '掃一次主控台的 QR，之後每場比賽都會自動填好。'),
      route: '/scout',
      steps: [
        {
          text: tx(
            'This is the Scout page: each scout uses it on their phone to record one robot per match.',
            '這是「偵察員」頁：每位偵察員在手機上用它記錄每場比賽中的一台機器人。',
          ),
        },
        {
          target: { aria: 'scanAssignment' },
          do: 'tap',
          text: tx('Before your first shift, tap {t:scanAssignment}.', '第一個班次開始前，點「{t:scanAssignment}」。'),
        },
        {
          target: '[data-guide="demo-camera"]',
          do: 'showQr',
          codes: (ctx) => assignmentQrCodes(ctx.data, demoScout(ctx)),
          text: (ctx) =>
            tx(
              `Point the camera at your code on the hub’s Rotation page. Here ${demoScout(ctx)}’s code is being read.`,
              `把相機對準主控台「輪班」頁上你的 QR。這裡正在讀取 ${demoScout(ctx)} 的 QR。`,
            ),
        },
        {
          target: { label: 'pickName' },
          text: tx('Your name now comes from the QR and is locked, so nobody scouts under the wrong name.', '你的名字現在由 QR 帶入並鎖定，不會用錯名字偵察。'),
        },
        {
          target: { label: 'matchNumber' },
          text: tx(
            'Match number, station and team for your next match are filled in too. After each match it jumps to your next one.',
            '下一場的場次、站位和隊號也都填好了。每場結束後會自動跳到你的下一場。',
          ),
        },
        {
          target: { label: 'override' },
          text: tx(
            'If the schedule changes (a replay, a swap with another scout), turn on {t:override} and type the match info yourself.',
            '如果賽程有變（重賽、和別人換班），打開「{t:override}」自己輸入比賽資訊。',
          ),
        },
        {
          target: { label: 'practice' },
          text: tx('{t:practice} keeps this match apart from the real data.', '「{t:practice}」會把這場和真正的資料分開。'),
        },
        {
          target: { label: 'start' },
          do: 'tap',
          text: tx('When the robots are on the field, tap {t:start}.', '機器人上場後，點「{t:start}」。'),
        },
      ],
    },
    {
      id: 'start',
      title: tx('Start position', '起始位置'),
      summary: tx('Mark where the robot starts and whether it holds a game piece.', '標出機器人的起始位置，以及是否預載遊戲物件。'),
      route: '/scout',
      prepare: (seed, ctx) => withSession(seed, ctx, 'start'),
      steps: [
        {
          target: { aria: 'startPosition' },
          text: tx('This drawing is the field. Your alliance’s wall is on the left.', '這張圖是場地，你們聯盟的牆在左邊。'),
        },
        {
          target: '[role="radio"][aria-label]:nth-of-type(3)',
          do: 'tap',
          text: tx('Tap the box where your robot starts.', '點機器人起始所在的方格。'),
        },
        {
          target: { label: 'hasPreload' },
          do: 'tap',
          text: tx('Tap {t:hasPreload} if the robot starts holding a game piece.', '如果機器人開場就拿著遊戲物件，點「{t:hasPreload}」。'),
        },
        {
          target: { label: 'switchOrientation' },
          do: 'tap',
          text: tx('If the drawing looks mirrored from your seat, {t:switchOrientation} flips it. Your phone remembers this.', '如果從你的座位看起來是相反的，「{t:switchOrientation}」可以翻轉圖。手機會記住這個設定。'),
        },
        {
          target: { label: 'switchOrientation' },
          do: 'tap',
          text: tx('Tap it again to flip back.', '再點一次就翻回來。'),
        },
        {
          target: { label: 'dragRobot' },
          do: 'tap',
          text: tx('Robot not in any box? Tap {t:dragRobot}…', '機器人不在任何方格裡？點「{t:dragRobot}」…'),
        },
        {
          target: { aria: 'startPosition' },
          do: 'slide',
          from: [40, 50],
          to: [30, 28],
          text: tx('…then slide the robot to where it really is (only on your half of the field).', '…再把機器人滑到它實際的位置（只能在你們的半場）。'),
        },
        {
          target: { label: 'noShow', exact: true },
          text: tx('If the robot never comes out, tap {t:noShow} instead.', '如果機器人沒有上場，改點「{t:noShow}」。'),
        },
        {
          target: { label: 'proceed' },
          do: 'tap',
          text: tx('Tap {t:proceed} when the match starts: the match clock starts now.', '比賽開始時點「{t:proceed}」：比賽計時從這裡開始。'),
        },
      ],
    },
    {
      id: 'match',
      title: tx('Log the match', '記錄比賽'),
      summary: tx('Tap for every action, fix mistakes with undo or by typing a count, time defense and incaps.', '每個動作點一下，用復原或輸入數字修正錯誤，計時防守和故障。'),
      route: '/scout',
      prepare: (seed, ctx) => withSession(seed, ctx, 'match', ctx.season.start ? [{ type: 'setStart', start: ctx.season.start.positions[0].id, preload: true }] : []),
      steps: [
        {
          text: (ctx) =>
            tx(
              `The match has started, in ${firstPhase(ctx.season).label}. Tap a button every time your robot does that thing. Each button shows its count for this part of the match.`,
              `比賽開始了，現在是 ${firstPhase(ctx.season).label}。機器人每做一件事就點一次對應的按鈕。按鈕上會顯示這個階段的次數。`,
            ),
        },
        {
          target: (ctx) => ({ text: topScorer(ctx.season, firstPhase(ctx.season).id).label }),
          do: 'tap',
          text: (ctx) => tx(`It scored: tap ${topScorer(ctx.season, firstPhase(ctx.season).id).label}.`, `它得分了：點「${topScorer(ctx.season, firstPhase(ctx.season).id).label}」。`),
        },
        {
          target: (ctx) => ({ text: topScorer(ctx.season, firstPhase(ctx.season).id).label }),
          do: 'tap',
          text: tx('Scored again: tap again. The count goes up.', '又得分了：再點一次，次數會增加。'),
        },
        {
          target: (ctx) => ({ text: (noPointAction(ctx.season, firstPhase(ctx.season).id) ?? topScorer(ctx.season, firstPhase(ctx.season).id)).label }),
          do: 'tap',
          text: (ctx) => {
            const a = noPointAction(ctx.season, firstPhase(ctx.season).id) ?? topScorer(ctx.season, firstPhase(ctx.season).id)
            return tx(`Oops, ${a.label} was tapped by mistake…`, `糟糕，不小心點到「${a.label}」…`)
          },
        },
        {
          target: { label: 'undo', exact: true },
          do: 'tap',
          text: tx('…{t:undo} takes back the last tap.', '…「{t:undo}」會取消最後一次點擊。'),
        },
        {
          target: { label: 'redo', exact: true },
          do: 'tap',
          text: tx('{t:redo} puts it back, if you undid too much.', '如果復原太多，「{t:redo}」可以放回來。'),
        },
        {
          target: { label: 'undo', exact: true },
          do: 'tap',
          text: tx('(Undo again: that tap really was a mistake.)', '（再復原一次：那一下真的是點錯了。）'),
        },
        {
          target: { label: 'next', exact: true },
          do: 'tap',
          text: (ctx) => tx(`When ${firstPhase(ctx.season).label} ends, tap {t:next}.`, `${firstPhase(ctx.season).label} 結束時，點「{t:next}」。`),
        },
        {
          target: (ctx) => ({ text: topScorer(ctx.season, secondPhase(ctx.season).id).label }),
          do: 'tap',
          text: (ctx) => tx(`Now it’s ${secondPhase(ctx.season).label}. The counts start fresh for this part of the match.`, `現在是 ${secondPhase(ctx.season).label}，這個階段的次數重新開始算。`),
        },
        {
          target: (ctx) => ({ text: topScorer(ctx.season, secondPhase(ctx.season).id).label }),
          do: 'longPress',
          text: tx('Lost count? Press and hold a button to type the number instead.', '數不清了？長按按鈕就能直接輸入數字。'),
        },
        {
          target: 'input[inputmode="numeric"]',
          do: 'type',
          value: '5',
          text: tx('Type the right count…', '輸入正確的次數…'),
        },
        {
          target: { aria: 'save' },
          do: 'tap',
          text: tx('…and tap ✓ to save it. Undo can take this back too.', '…再點 ✓ 儲存。這一步也可以復原。'),
        },
        {
          target: (ctx) => ({ text: holdAction(ctx.season)?.label ?? topScorer(ctx.season, secondPhase(ctx.season).id).label }),
          do: 'hold',
          ms: 2500,
          text: (ctx) =>
            tx(
              `Some buttons time things. Press and hold ${holdAction(ctx.season)?.label ?? ''} for as long as it lasts.`,
              `有些按鈕是計時用的。按住「${holdAction(ctx.season)?.label ?? ''}」，持續多久就按多久。`,
            ),
        },
        {
          target: (ctx) => ({ text: holdAction(ctx.season)?.label ?? '' }),
          do: 'doubleTap',
          text: tx('For something long, double-tap instead: it keeps timing by itself, so you don’t have to keep holding.', '時間很長時改成點兩下：它會自己持續計時，不用一直按著。'),
        },
        {
          target: (ctx) => ({ text: holdAction(ctx.season)?.label ?? '' }),
          pause: 1200,
          text: tx('The button turns orange and the seconds keep counting.', '按鈕會變橘色，秒數持續增加。'),
        },
        {
          target: (ctx) => ({ text: holdAction(ctx.season)?.label ?? '' }),
          do: 'tap',
          text: tx('Tap it once more to stop.', '再點一次就停止。'),
        },
        {
          target: { label: 'incap', exact: true },
          do: 'tap',
          text: tx('If the robot stops moving, tap {t:incap}. It times how long the robot is dead, and blocks other buttons meanwhile.', '如果機器人不動了，點「{t:incap}」。它會計時機器人停擺多久，期間其他按鈕會暫停。'),
        },
        {
          target: { label: 'incapOn' },
          do: 'tap',
          pause: 300,
          text: tx('Tap it again as soon as the robot moves again.', '機器人恢復動作時，馬上再點一次。'),
        },
        {
          target: { label: 'noShow', exact: true },
          text: tx('{t:noShow} is for a robot that never came onto the field.', '「{t:noShow}」是給沒有上場的機器人用的。'),
        },
        {
          target: { label: 'next', exact: true },
          do: 'tap',
          text: tx('Tap {t:next} for each part of the match…', '每個階段結束都點「{t:next}」…'),
        },
        {
          target: { label: 'next', exact: true },
          do: 'tap',
          text: tx('…and after the last part, {t:next} opens the finish screen.', '…最後一個階段之後，「{t:next}」會打開結束畫面。'),
        },
      ],
    },
    {
      id: 'finish',
      title: tx('Tags and QR code', '標籤與 QR'),
      summary: tx('After the match: endgame, quick tags, notes, then the QR for the hub.', '賽後：終局結果、快速標籤、備註，然後產生給主控台的 QR。'),
      route: '/scout',
      prepare: (seed, ctx) => {
        withSession(seed, ctx, 'finish', playedMatchEvents(ctx.season))
        seed.local = { ...seed.local, 'scout.pastQrs': '[]' }
      },
      steps: [
        {
          target: (ctx) => ({ text: bestEndgame(ctx.season).label, exact: true }),
          do: 'tap',
          text: tx('First, how did the endgame go? Pick one. This one is required.', '首先，終局結果如何？選一個。這題必填。'),
        },
        {
          target: (ctx) => ({ label: 'level3', within: `[aria-label="${levelTag(ctx.season)?.label ?? ''}"]` }),
          do: 'tap',
          text: (ctx) =>
            tx(
              `Then rate your robot. ${levelTag(ctx.season)?.label ?? ''}: 1 is poor, 4 is great. Tags marked * are required.`,
              `接著幫機器人評分。${levelTag(ctx.season)?.label ?? ''}：1 是差，4 是很好。有 * 的標籤必填。`,
            ),
        },
        // Every other required 1-4 tag gets rated too (the QR can't be made without them).
        ...SEASON.tags
          .filter((tag) => tag.kind === 'level' && tag.required && tag.id !== levelTag(SEASON)?.id)
          .map((tag, i) => ({
            target: { label: (i % 2 ? 'level4' : 'level2') as MessageKey, within: `[aria-label="${tag.label}"]` },
            do: 'tap' as const,
            text: tx(`${tag.label} is required too.`, `${tag.label} 也是必填。`),
          })),
        {
          target: (ctx) => ({ text: boolTag(ctx.season)?.label ?? '', exact: true }),
          do: 'tap',
          text: tx('Yes/no tags: tap the ones that happened. Tap again to undo.', '是/否標籤：有發生的就點一下，再點一次取消。'),
        },
        {
          target: 'textarea',
          do: 'type',
          value: 'Fast cycles, smooth driver',
          text: tx('Notes are for anything the buttons can’t say.', '按鈕表達不了的事，就寫在備註。'),
        },
        {
          target: { label: 'reviewThisMatch' },
          text: tx('Not sure about something? Turn on {t:reviewThisMatch} and the hub will double-check it.', '有不確定的地方？打開「{t:reviewThisMatch}」，主控台會再確認。'),
        },
        {
          target: { label: 'summary' },
          text: tx('Check the totals one last time before you finish.', '完成前最後確認一次總數。'),
        },
        {
          target: { label: 'finish' },
          do: 'tap',
          text: tx('Tap {t:finish}…', '點「{t:finish}」…'),
        },
        {
          target: { label: 'confirmQrYes' },
          do: 'tap',
          text: tx('…check it’s the right match and team, then {t:confirmQrYes}.', '…確認場次和隊號正確，再點「{t:confirmQrYes}」。'),
        },
        {
          target: { label: 'showQr' },
          text: tx('Hold your phone up to the hub laptop’s camera. If there’s a lot of data, the code plays as a loop; keep holding until the hub turns green.', '把手機對著主控台筆電的相機。資料多時 QR 會輪播，持續對著直到主控台變綠色。'),
        },
        {
          target: { label: 'iMadeMistake' },
          do: 'tap',
          text: tx('Realised you made a mistake? Tap {t:iMadeMistake}…', '發現自己記錯了？點「{t:iMadeMistake}」…'),
        },
        {
          target: { label: 'mistakeWhat' },
          do: 'type',
          value: 'Tapped the wrong button once',
          text: tx('…say what was wrong…', '…寫下哪裡錯了…'),
        },
        {
          target: { label: 'addToQr' },
          do: 'tap',
          text: tx('…and {t:addToQr}. The hub sees the note and can fix the record.', '…再點「{t:addToQr}」。主控台會看到這個備註並修正紀錄。'),
        },
        {
          target: { label: 'editMatchInfo' },
          text: tx('Wrong match or team number? {t:editMatchInfo} fixes the QR. (Locked when your assignment QR filled it in.)', '場次或隊號錯了？「{t:editMatchInfo}」可以修正 QR。（由分配 QR 填入時會鎖定。）'),
        },
        {
          target: { label: 'newMatch' },
          do: 'tap',
          text: tx('Once the hub has it, tap {t:newMatch}. It jumps to your next assigned match.', '主控台掃好後，點「{t:newMatch}」，會跳到你被分配的下一場。'),
        },
        {
          target: { label: 'pastQrs' },
          text: tx('Every code you made stays here until the event ends, in case the hub needs it again.', '你產生的每個 QR 都會留在這裡直到賽事結束，以防主控台需要重掃。'),
        },
      ],
    },
  ],
}
