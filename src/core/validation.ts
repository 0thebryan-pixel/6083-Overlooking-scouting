// Core: validation. Adds up what the 3 scouts of an alliance counted and compares it with TBA's
// official score breakdown (keys mapped in the season config), so wrong counts get spotted.
// Differences within a tolerance % pass; scouts' own mistake notes and review flags ride along.
import { STATIONS, summarize, type MatchRecord, type Station } from './match'
import type { Season } from './season'
import type { ScheduledMatch } from './tba'

export interface CheckResult {
  id: string
  label: string
  scouted: number
  official: number
  diff: number
  /** |diff| as % of the official number (100 when official is 0 and diff is not). */
  pct: number
  ok: boolean
}

export interface AllianceValidation {
  checks: CheckResult[]
  /** Stations with no record yet. */
  missing: Station[]
  scouts: string[]
  /** Scouts who said "I made a mistake", with their note. */
  mistakes: { scout: string; team: number; note: string }[]
  /** Teams a scout flagged "Review this match". */
  reviews: number[]
}

export interface MatchValidation {
  matchNumber: number
  status: 'ok' | 'mismatch' | 'incomplete' | 'waiting'
  alliances: { red: AllianceValidation; blue: AllianceValidation }
  /** Largest % off among the failing checks (0 when none). */
  maxPct: number
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function validateEvent(records: MatchRecord[], schedule: ScheduledMatch[], season: Season, tolerancePct = 0): MatchValidation[] {
  const real = records.filter((r) => !r.disabled && !r.header.practice)
  return schedule.map((m) => {
    const inMatch = real.filter((r) => r.header.matchNumber === m.matchNumber)
    const alliance = (color: 'red' | 'blue'): AllianceValidation => {
      const stations = STATIONS.filter((s) => s.startsWith(color))
      const byStation = stations.map((s) => inMatch.filter((r) => r.header.station === s))
      const missing = stations.filter((_, i) => byStation[i].length === 0)
      const scouts = [...new Set(byStation.flat().map((r) => r.header.scoutName))]
      const breakdown = m.breakdown?.[color] ?? {}
      const checks = season.tbaChecks.map((check) => {
        // Per station, average the scouts who watched it; then add the stations up.
        const scouted = round1(
          byStation.reduce((sum, recs) => {
            if (recs.length === 0) return sum
            const perScout = recs.map((r) => {
              const metrics = summarize(r, season)
              return check.sum.reduce((s, part) => s + (metrics[`${part.action}.${part.phase ?? 'total'}`] ?? 0), 0)
            })
            return sum + perScout.reduce((a, b) => a + b, 0) / perScout.length
          }, 0),
        )
        const official = Number(breakdown[check.tbaKey] ?? 0)
        const diff = round1(scouted - official)
        const pct = diff === 0 ? 0 : official === 0 ? 100 : round1((Math.abs(diff) / official) * 100)
        return { id: check.id, label: check.label, scouted, official, diff, pct, ok: pct <= tolerancePct }
      })
      const all = byStation.flat()
      const mistakes = all.filter((r) => r.mistake).map((r) => ({ scout: r.header.scoutName, team: r.header.teamNumber, note: r.mistake! }))
      const reviews = [...new Set(all.filter((r) => r.review).map((r) => r.header.teamNumber))]
      return { checks, missing, scouts, mistakes, reviews }
    }
    const red = alliance('red')
    const blue = alliance('blue')
    let status: MatchValidation['status']
    if (!m.played || !m.breakdown) status = 'waiting'
    else if (red.missing.length > 0 || blue.missing.length > 0) status = 'incomplete'
    else status = [...red.checks, ...blue.checks].every((c) => c.ok) ? 'ok' : 'mismatch'
    const failing = status === 'mismatch' ? [...red.checks, ...blue.checks].filter((c) => !c.ok) : []
    const maxPct = failing.reduce((max, c) => Math.max(max, c.pct), 0)
    return { matchNumber: m.matchNumber, status, alliances: { red, blue }, maxPct }
  })
}

/** Per scout: how many alliances they scouted were flagged (a refresher list, not blame). */
export function scoutErrorCounts(results: MatchValidation[]): { scout: string; flagged: number; matches: number[] }[] {
  const counts = new Map<string, number[]>()
  for (const m of results) {
    if (m.status !== 'mismatch') continue
    for (const a of [m.alliances.red, m.alliances.blue]) {
      if (a.checks.every((c) => c.ok)) continue
      for (const scout of a.scouts) counts.set(scout, [...(counts.get(scout) ?? []), m.matchNumber])
    }
  }
  return [...counts.entries()]
    .map(([scout, matches]) => ({ scout, flagged: matches.length, matches }))
    .sort((a, b) => b.flagged - a.flagged || a.scout.localeCompare(b.scout))
}
