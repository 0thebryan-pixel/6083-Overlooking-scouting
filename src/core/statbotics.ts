// Core: Statbotics (statbotics.io) predictions. Statbotics publishes an EPA-based predicted score
// and win chance for every match. The hub fetches them from the public v3 API (no key needed) or
// takes the same JSON pasted in, so the Schedule page can show them next to our own predictions
// and count which source picked more winners.
import type { ScheduledMatch } from './tba'

export interface SbPrediction {
  red: number
  blue: number
  /** Chance red wins, 0-1. */
  redWin: number
}

/** Match number -> Statbotics prediction (qualification matches only). */
export type SbPredictions = Record<number, SbPrediction>

interface SbMatch {
  comp_level: string
  match_number: number
  pred?: { red_win_prob: number; red_score: number; blue_score: number }
}

const round1 = (n: number) => Math.round(n * 10) / 10
const round2 = (n: number) => Math.round(n * 100) / 100

export function parseStatbotics(json: unknown): SbPredictions {
  if (!Array.isArray(json)) throw new Error('Not a Statbotics match list')
  const out: SbPredictions = {}
  for (const m of json as SbMatch[]) {
    if (m.comp_level !== 'qm' || !m.pred) continue
    out[m.match_number] = { red: round1(m.pred.red_score), blue: round1(m.pred.blue_score), redWin: round2(m.pred.red_win_prob) }
  }
  return out
}

export function statboticsUrl(eventKey: string): string {
  return `https://api.statbotics.io/v3/matches?event=${encodeURIComponent(eventKey)}&elim=false&limit=1000`
}

export async function fetchStatbotics(eventKey: string, fetchFn: typeof fetch = fetch): Promise<SbPredictions> {
  const res = await fetchFn(statboticsUrl(eventKey))
  if (!res.ok) throw new Error(`Statbotics: HTTP ${res.status}`)
  return parseStatbotics(await res.json())
}

export interface Accuracy {
  /** Played matches with a result and both predictions. */
  played: number
  /** How many of those each source called right (ties count for nobody). */
  ours: number
  statbotics: number
  /** Played matches that had a Statbotics prediction. */
  both: number
}

export function compareAccuracy(schedule: ScheduledMatch[], ourRedWin: (m: ScheduledMatch) => number, sb: SbPredictions): Accuracy {
  const out: Accuracy = { played: 0, ours: 0, statbotics: 0, both: 0 }
  for (const m of schedule) {
    if (!m.score || m.score.red === m.score.blue) continue
    const redWon = m.score.red > m.score.blue
    out.played += 1
    if (ourRedWin(m) > 0.5 === redWon && ourRedWin(m) !== 0.5) out.ours += 1
    const p = sb[m.matchNumber]
    if (!p) continue
    out.both += 1
    if (p.redWin > 0.5 === redWon && p.redWin !== 0.5) out.statbotics += 1
  }
  return out
}
