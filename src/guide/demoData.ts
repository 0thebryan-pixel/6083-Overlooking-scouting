// Guide: random demo event for the guide's demos. From one seed it makes a made-up event (teams with
// invented names, a qualification schedule, scores, scout records, TBA check numbers and Statbotics
// guesses), so every demo has believable data. The same seed always gives the same event, so
// stepping back and forth in a demo shows the same numbers; a new play gets a new seed.
// This data only ever lives in the guide's in-memory sandbox (see shared/kv.ts).
import { STATIONS, summarize, type MatchRecord, type Station } from '../core/match'
import type { Season } from '../core/season'
import type { SbPredictions } from '../core/statbotics'
import { generateTestData, seededRandom } from '../core/testdata'
import type { EventTeam, ScheduledMatch } from '../core/tba'
import type { StoredEvent } from '../hub/storage'
import { encodeAssignments, type ScoutAssignments } from '../core/assignments'
import { encodeRecord, toFrames } from '../core/qr'
import { buildRotation } from '../core/rotation'
import { buildSnapshot, encodeSnapshot } from '../core/snapshot'
import { teamStats } from '../core/stats'

export const DEMO_EVENT_KEY = '2027demo'
const MATCHES = 40
const PLAYED = 30
const TEAM_COUNT = 30

const NAME_A = ['Robo', 'Iron', 'Circuit', 'Turbo', 'Quantum', 'Steel', 'Neon', 'Atomic', 'Galactic', 'Thunder', 'Pixel', 'Rocket', 'Cyber', 'Solar', 'Jade']
const NAME_B = ['Raptors', 'Owls', 'Wizards', 'Pandas', 'Falcons', 'Tigers', 'Sparks', 'Knights', 'Dragons', 'Gears', 'Comets', 'Bolts', 'Foxes', 'Lynx', 'Monkeys']

export interface DemoEvent {
  seed: number
  roster: string[]
  teams: EventTeam[]
  event: StoredEvent
  records: MatchRecord[]
  statbotics: SbPredictions
  /** The event as TBA's API would send it, for the demo's pretend TBA download. */
  tbaMatches: unknown[]
  tbaTeams: unknown[]
  /** Statbotics' API answer, for the demo's pretend Statbotics download. */
  sbMatches: unknown[]
}

export const DEMO_ROSTER = ['Amy', 'Ben', 'Chloe', 'Daniel', 'Emma', 'Frank', 'Grace', 'Henry']

/** A fresh random seed for a new play of a demo. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 31)

export function makeDemoEvent(season: Season, ourTeam: number, seed: number): DemoEvent {
  const rnd = seededRandom(seed)
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]

  // Teams: ours plus random numbers with invented names.
  const numbers = new Set<number>([ourTeam])
  while (numbers.size < TEAM_COUNT) numbers.add(100 + Math.floor(rnd() * 9800))
  const usedNames = new Set<string>()
  const teams: EventTeam[] = [...numbers]
    .sort((a, b) => a - b)
    .map((number) => {
      let name = number === ourTeam ? 'OVERLOOKING' : `${pick(NAME_A)} ${pick(NAME_B)}`
      while (usedNames.has(name)) name = `${pick(NAME_A)} ${pick(NAME_B)}`
      usedNames.add(name)
      return { number, name }
    })

  // Schedule: each match takes the six teams that have played least so far (random tie-break).
  const played = new Map(teams.map((t) => [t.number, 0]))
  const blank: ScheduledMatch[] = []
  for (let n = 1; n <= MATCHES; n++) {
    const order = teams.map((t) => ({ team: t.number, key: played.get(t.number)! + rnd() })).sort((a, b) => a.key - b.key)
    const six = order.slice(0, 6).map((o) => o.team)
    six.forEach((t) => played.set(t, played.get(t)! + 1))
    const teamsBy = Object.fromEntries(STATIONS.map((s, i) => [s, six[i]])) as Record<Station, number>
    blank.push({ matchNumber: n, teams: teamsBy, played: n <= PLAYED })
  }

  const data = generateTestData(blank, season, { eventKey: DEMO_EVENT_KEY, roster: DEMO_ROSTER, seed, playedUpTo: PLAYED })

  // Scores: what the scouts saw for each alliance, plus a few foul points.
  const schedule = data.schedule.map((m) => {
    if (!m.played) return m
    const total = (color: 'red' | 'blue') =>
      data.records
        .filter((r) => r.header.matchNumber === m.matchNumber && r.header.station.startsWith(color) && r.header.teamNumber === m.teams[r.header.station])
        .reduce((sum, r) => sum + (summarize(r, season)['points.total'] ?? 0), 0)
    return { ...m, score: { red: Math.round(total('red') + rnd() * 8), blue: Math.round(total('blue') + rnd() * 8) } }
  })

  // Statbotics guesses: near the real score, with some noise.
  const statbotics: SbPredictions = {}
  const sbMatches: unknown[] = []
  for (const m of schedule) {
    const guess = (actual: number | undefined) => Math.max(10, (actual ?? 60 + rnd() * 40) + (rnd() - 0.5) * 30)
    const red = Math.round(guess(m.score?.red) * 10) / 10
    const blue = Math.round(guess(m.score?.blue) * 10) / 10
    const redWin = Math.round(Math.min(0.97, Math.max(0.03, 0.5 + (red - blue) / 60)) * 100) / 100
    statbotics[m.matchNumber] = { red, blue, redWin }
    sbMatches.push({ comp_level: 'qm', match_number: m.matchNumber, pred: { red_win_prob: redWin, red_score: red, blue_score: blue } })
  }

  const event: StoredEvent = { eventKey: DEMO_EVENT_KEY, schedule, teams, source: 'tba', updatedAt: new Date().toISOString() }
  const key = (n: number) => `frc${n}`
  const tbaMatches = schedule.map((m) => ({
    comp_level: 'qm',
    match_number: m.matchNumber,
    alliances: {
      red: { score: m.score?.red ?? -1, team_keys: [m.teams.red1, m.teams.red2, m.teams.red3].map(key) },
      blue: { score: m.score?.blue ?? -1, team_keys: [m.teams.blue1, m.teams.blue2, m.teams.blue3].map(key) },
    },
    score_breakdown: m.breakdown ?? null,
  }))
  const tbaTeams = teams.map((t) => ({ team_number: t.number, nickname: t.name }))
  return { seed, roster: DEMO_ROSTER, teams, event, records: data.records, statbotics, tbaMatches, tbaTeams, sbMatches }
}

/** One scout's assignments from the demo event's rotation (what the hub's assignment QR holds). */
export function demoAssignments(data: DemoEvent, scoutName: string, from = 1): ScoutAssignments {
  const rotation = buildRotation(data.event.schedule, data.roster, { shiftLength: 10 })
  const matches = rotation.ok
    ? rotation.assignments.filter((a) => a.scoutName === scoutName && a.matchNumber >= from).map(({ matchNumber, station, teamNumber }) => ({ matchNumber, station, teamNumber }))
    : []
  return { eventKey: data.event.eventKey, scoutName, matches }
}

/** The QR frames the hub's Rotation page would show for one scout. */
export function assignmentQrCodes(data: DemoEvent, scoutName: string, from = 1): string[] {
  return toFrames(encodeAssignments(demoAssignments(data, scoutName, from)))
}

/** The QR frames of the hub's coach snapshot for the demo event. */
export function snapshotQrCodes(data: DemoEvent, season: Season, ourTeam: number): string[] {
  const snap = buildSnapshot({ eventKey: data.event.eventKey, createdAt: new Date().toISOString(), stats: teamStats(data.records, season), schedule: data.event.schedule, season, ourTeam })
  return toFrames(encodeSnapshot(snap))
}

/** QR frames for scout records, as the scouts' phones would show them. */
export function recordQrCodes(records: MatchRecord[], season: Season): string[][] {
  return records.map((r) => toFrames(encodeRecord(r, season)))
}
