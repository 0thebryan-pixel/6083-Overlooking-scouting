// Guide demos: small helpers the scripts share. They pick buttons and tags from the season file
// (so the scripts keep working after the 2027 season config replaces the demo game) and build
// scout-phone states for chapters that start mid-match.
import { initialMatch, matchReducer, type MatchEvent, type MatchState } from '../../core/match'
import type { ActionDef, Season } from '../../core/season'
import type { ScoutSession } from '../../scout/session'
import { demoAssignments } from '../demoData'
import type { DemoSeed } from '../demoEnv'
import type { DemoContext, Text } from '../types'

/** Shorthand for a two-language text. */
export const tx = (en: string, zh: string): Text => ({ en, 'zh-TW': zh })

/** The demo scout whose phone the scout demos show. */
export const demoScout = (ctx: DemoContext) => ctx.data.roster[0]

export const firstPhase = (s: Season) => s.phases[0]
export const secondPhase = (s: Season) => s.phases[Math.min(1, s.phases.length - 1)]

const pointsIn = (a: ActionDef, phase: string) => a.points?.[phase] ?? 0

/** Tap buttons shown in a phase, best-scoring first. */
export function tapActions(s: Season, phase: string): ActionDef[] {
  return s.actions.filter((a) => a.kind === 'tap' && a.phases.includes(phase)).sort((a, b) => pointsIn(b, phase) - pointsIn(a, phase))
}

/** The highest-scoring tap button of a phase (e.g. "Score high"). */
export const topScorer = (s: Season, phase: string) => tapActions(s, phase)[0]
/** A tap button worth no points (e.g. "Miss"), if the season has one. */
export const noPointAction = (s: Season, phase: string) => tapActions(s, phase).find((a) => !a.points)
/** The first hold button (e.g. "Playing defense"), if any. */
export const holdAction = (s: Season) => s.actions.find((a) => a.kind === 'hold')
/** The first level (1-4) tag and the first yes/no tag. */
export const levelTag = (s: Season) => s.tags.find((t) => t.kind === 'level')
export const boolTag = (s: Season) => s.tags.find((t) => t.kind === 'bool')
/** The endgame option with the most points. */
export const bestEndgame = (s: Season) => [...s.endgame].sort((a, b) => b.points - a.points)[0]

/** Puts the demo scout's assignment QR (already scanned) on the phone. */
export function withAssignments(seed: DemoSeed, ctx: DemoContext) {
  seed.local = { ...seed.local, 'scout.assignments': JSON.stringify(demoAssignments(ctx.data, demoScout(ctx))) }
}

/** A scout phone that is on `screen` for the demo scout's first assigned match. */
export function withSession(seed: DemoSeed, ctx: DemoContext, screen: ScoutSession['screen'], events: MatchEvent[] = []) {
  withAssignments(seed, ctx)
  const a = demoAssignments(ctx.data, demoScout(ctx))
  const first = a.matches[0]
  const header = {
    eventKey: a.eventKey,
    matchNumber: first?.matchNumber ?? 1,
    teamNumber: first?.teamNumber ?? ctx.data.teams[0].number,
    station: first?.station ?? 'red1',
    scoutName: a.scoutName,
    practice: false,
  }
  let match: MatchState = initialMatch(header, ctx.season)
  for (const e of events) match = matchReducer(match, e, ctx.season)
  const session: ScoutSession = { screen, header, match, startedAt: Date.now(), payload: '' }
  seed.local = { ...seed.local, 'scout.session': JSON.stringify(session) }
}

/** A believable match log for the "after the match" chapter: a few scores in each phase. */
export function playedMatchEvents(s: Season): MatchEvent[] {
  const events: MatchEvent[] = []
  let t = 1
  const start = s.start?.positions[0]?.id
  if (start) events.push({ type: 'setStart', start, preload: true })
  s.phases.forEach((p, i) => {
    if (i > 0) events.push({ type: 'nextPhase' })
    const taps = tapActions(s, p.id)
    for (let k = 0; k < (i === 0 ? 2 : 5); k++) {
      const a = taps[k % Math.max(1, Math.min(2, taps.length))]
      if (a) events.push({ type: 'tap', action: a.id, t: (t += 4) })
    }
  })
  return events
}
