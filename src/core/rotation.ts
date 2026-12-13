// Core: scout rotation. Splits the qualification schedule into shifts; each shift has 6 active
// scouts (the rest take a break, taken in turns), and each match gives scouts the robots they
// have watched least, so nobody keeps scouting the same team.
import { STATIONS, type Station } from './match'
import type { ScheduledMatch } from './tba'

export interface Assignment {
  matchNumber: number
  station: Station
  teamNumber: number
  scoutName: string
}

export interface RotationOptions {
  /** Matches per shift (about 10 matches is roughly one hour). */
  shiftLength: number
}

export type RotationResult = { ok: true; assignments: Assignment[] } | { ok: false; error: string }

const PER_MATCH = STATIONS.length

export function buildRotation(schedule: ScheduledMatch[], roster: string[], opts: RotationOptions): RotationResult {
  if (roster.length < PER_MATCH) return { ok: false, error: `Need at least ${PER_MATCH} scouts, roster has ${roster.length}` }
  const restPerShift = roster.length - PER_MATCH
  const matches = [...schedule].sort((a, b) => a.matchNumber - b.matchNumber)
  const seen = new Map<string, number>() // "scout|team" -> times watched
  const lastStation = new Map<string, Station>()
  const assignments: Assignment[] = []

  matches.forEach((m, i) => {
    const shift = Math.floor(i / opts.shiftLength)
    // Rolling window of resting scouts so breaks go around the roster in turn.
    const resting = new Set(
      Array.from({ length: restPerShift }, (_, k) => roster[(shift * restPerShift + k) % roster.length]),
    )
    const active = roster.filter((name) => !resting.has(name))
    const best = bestPermutation(active, (scout, stationIndex) => {
      const station = STATIONS[stationIndex]
      const team = m.teams[station]
      // Watching a team again costs most; sitting at the same station as last match a little.
      return (seen.get(`${scout}|${team}`) ?? 0) * 10 + (lastStation.get(scout) === station ? 1 : 0)
    })
    best.forEach((scout, stationIndex) => {
      const station = STATIONS[stationIndex]
      const team = m.teams[station]
      seen.set(`${scout}|${team}`, (seen.get(`${scout}|${team}`) ?? 0) + 1)
      lastStation.set(scout, station)
      assignments.push({ matchNumber: m.matchNumber, station, teamNumber: team, scoutName: scout })
    })
  })
  return { ok: true, assignments }
}

/** Tries every order of the 6 scouts (720 options) and returns the cheapest; first one wins ties. */
function bestPermutation(scouts: string[], cost: (scout: string, stationIndex: number) => number): string[] {
  let best: string[] = scouts
  let bestCost = Infinity
  const used = new Array(scouts.length).fill(false)
  const current: string[] = []
  const walk = (sum: number) => {
    if (sum >= bestCost) return
    if (current.length === scouts.length) {
      bestCost = sum
      best = [...current]
      return
    }
    for (let i = 0; i < scouts.length; i++) {
      if (used[i]) continue
      used[i] = true
      current.push(scouts[i])
      walk(sum + cost(scouts[i], current.length - 1))
      current.pop()
      used[i] = false
    }
  }
  walk(0)
  return best
}
