// Core: suggested fixes for conflicts (two QR codes claiming the same team in one match), using
// the TBA schedule and score breakdown once the hub has downloaded them.
// 1. Wrong team typed: TBA puts the team at another station, so an entry from a different
//    station most likely meant the team TBA lists at its own station -> suggest that team.
// 2. Real duplicate (both at the right station): keep the entry whose counts match TBA's
//    breakdown better and suggest leaving the other out of stats.
import { STATIONS, type MatchHeader, type MatchRecord } from './match'
import { recordKey } from './records'
import type { Season } from './season'
import type { ScheduledMatch } from './tba'
import { validateEvent } from './validation'

export type ConflictFix =
  | { kind: 'team'; record: MatchRecord; header: MatchHeader; tbaStation: string }
  | { kind: 'disable'; record: MatchRecord; keep: MatchRecord; offBy: number; keepOffBy: number }

/** How far the alliance's scouted counts are from TBA's when only `record` covers its station. */
function allianceOffBy(record: MatchRecord, others: MatchRecord[], all: MatchRecord[], match: ScheduledMatch, season: Season): number {
  const otherKeys = new Set(others.map((r) => recordKey(r.header)))
  const kept = all.filter((r) => !otherKeys.has(recordKey(r.header)))
  const [result] = validateEvent(kept, [match], season)
  const color = record.header.station.startsWith('red') ? 'red' : 'blue'
  return result.alliances[color].checks.reduce((sum, c) => sum + Math.abs(c.diff), 0)
}

/** Fixes for one conflict group, or [] when the schedule can't tell which entry is wrong. */
export function suggestConflictFix(
  group: MatchRecord[],
  schedule: ScheduledMatch[] | undefined,
  records: MatchRecord[],
  season: Season,
): ConflictFix[] {
  const h = group[0].header
  if (h.practice || !schedule) return []
  const match = schedule.find((m) => m.matchNumber === h.matchNumber)
  if (!match) return []
  const tbaStation = STATIONS.find((s) => match.teams[s] === h.teamNumber)
  const enabled = records.filter((r) => !r.disabled && !r.header.practice && r.header.matchNumber === h.matchNumber)

  // Entries at a station where TBA has a different team: they meant that station's team.
  const fixes: ConflictFix[] = []
  for (const r of group) {
    if (r.header.station === tbaStation) continue
    const team = match.teams[r.header.station]
    // Only when nobody else already covers that team in this match.
    if (!team || enabled.some((o) => o !== r && o.header.teamNumber === team)) continue
    fixes.push({ kind: 'team', record: r, header: { ...r.header, teamNumber: team }, tbaStation: r.header.station })
  }
  if (fixes.length) return fixes

  // Same station twice: compare each entry with TBA's official counts.
  const atStation = group.filter((r) => r.header.station === tbaStation)
  if (atStation.length < 2 || !match.played || !match.breakdown || season.tbaChecks.length === 0) return []
  const scored = atStation
    .map((r) => ({ r, off: allianceOffBy(r, atStation.filter((o) => o !== r), records, match, season) }))
    .sort((a, b) => a.off - b.off)
  const best = scored[0]
  // A tie means TBA can't tell them apart.
  if (scored[1].off === best.off) return []
  return scored.slice(1).map(({ r, off }) => ({ kind: 'disable', record: r, keep: best.r, offBy: off, keepOffBy: best.off }))
}
