// Front-end: keeps this phone's scanned assignments (localStorage) and fills the match header
// from them, so scouts only type when the schedule changes.
import { local } from '../shared/kv'
import type { ScoutAssignments } from '../core/assignments'
import type { MatchHeader } from '../core/match'

const KEY = 'scout.assignments'

export function loadAssignments(): ScoutAssignments | undefined {
  try {
    const raw = local.get(KEY)
    return raw ? (JSON.parse(raw) as ScoutAssignments) : undefined
  } catch {
    return undefined
  }
}

export function saveAssignments(a: ScoutAssignments) {
  local.set(KEY, JSON.stringify(a))
}

/** Header for a match number: station + team from the assignment if this scout has that match. */
export function headerFor(header: MatchHeader, a: ScoutAssignments | undefined, matchNumber: number): MatchHeader {
  const mine = a?.matches.find((m) => m.matchNumber === matchNumber)
  if (!mine) return { ...header, matchNumber, teamNumber: 0 }
  return { ...header, matchNumber, station: mine.station, teamNumber: mine.teamNumber }
}
