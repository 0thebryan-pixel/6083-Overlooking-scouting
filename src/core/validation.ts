// Core: validation. Adds up what the 3 scouts of an alliance counted and compares it with TBA's
// official score breakdown (keys mapped in the season config), so wrong counts get spotted.
import { STATIONS, summarize, type MatchRecord, type Station } from './match'
import type { Season } from './season'
import type { ScheduledMatch } from './tba'

export interface CheckResult {
  id: string
  label: string
  scouted: number
  official: number
  diff: number
  ok: boolean
}

export interface AllianceValidation {
  checks: CheckResult[]
  /** Stations with no record yet. */
  missing: Station[]
  scouts: string[]
}

export interface MatchValidation {
  matchNumber: number
  status: 'ok' | 'mismatch' | 'incomplete' | 'waiting'
  alliances: { red: AllianceValidation; blue: AllianceValidation }
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function validateEvent(records: MatchRecord[], schedule: ScheduledMatch[], season: Season, tolerance = 0): MatchValidation[] {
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
        return { id: check.id, label: check.label, scouted, official, diff, ok: Math.abs(diff) <= tolerance }
      })
      return { checks, missing, scouts }
    }
    const red = alliance('red')
    const blue = alliance('blue')
    let status: MatchValidation['status']
    if (!m.played || !m.breakdown) status = 'waiting'
    else if (red.missing.length > 0 || blue.missing.length > 0) status = 'incomplete'
    else status = [...red.checks, ...blue.checks].every((c) => c.ok) ? 'ok' : 'mismatch'
    return { matchNumber: m.matchNumber, status, alliances: { red, blue } }
  })
}
