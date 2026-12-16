// Core: test data generator. Makes believable fake scout records for an imported event (e.g. a
// past event like 2026ausc) so every hub page can be tried before real scouting. Each team gets a
// hidden strength taken from its real alliance scores, so good teams look good in the stats;
// records follow the season config, so it keeps working after the season file changes.
// It also writes the season's TBA check numbers into the schedule (then makes a few scouts
// miscount, so some matches are flagged), plants a few no-shows, review flags, mistake notes
// and two conflicts (a duplicate and a typed-wrong team), and can pretend the event stopped
// early so later matches show predictions.
import { STATIONS, type LoggedAction, type MatchRecord, type Station } from './match'
import { correctionCells, setActionCount } from './corrections'
import { buildRotation } from './rotation'
import type { Season } from './season'
import type { ScheduledMatch } from './tba'

export interface TestDataOptions {
  eventKey: string
  roster: string[]
  /** Last match that counts as played; later matches lose their scores. Default: all. */
  playedUpTo?: number
  /** Same seed gives the same data. */
  seed?: number
}

export interface TestData {
  records: MatchRecord[]
  schedule: ScheduledMatch[]
}

/** Small seeded random generator (mulberry32) so test runs are repeatable. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Each team's strength from 0 (weakest) to 1 (strongest), from its average alliance score. */
export function teamStrengths(schedule: ScheduledMatch[], rnd: () => number): Map<number, number> {
  const sums = new Map<number, { total: number; n: number }>()
  for (const m of schedule) {
    for (const s of STATIONS) {
      const team = m.teams[s]
      const entry = sums.get(team) ?? { total: 0, n: 0 }
      if (m.score) {
        entry.total += s.startsWith('red') ? m.score.red : m.score.blue
        entry.n++
      }
      sums.set(team, entry)
    }
  }
  const avg = new Map([...sums].map(([team, e]) => [team, e.n ? e.total / e.n : NaN]))
  const known = [...avg.values()].filter((v) => !Number.isNaN(v)).sort((a, b) => a - b)
  const strengths = new Map<number, number>()
  for (const [team, v] of avg) {
    // Rank among teams (0..1); a team with no scores yet gets a random strength.
    const rank = Number.isNaN(v) || known.length < 2 ? rnd() : known.filter((k) => k < v).length / (known.length - 1)
    strengths.set(team, rank)
  }
  return strengths
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** One robot's match: scoring taps, misses, intakes and defense, shaped by its strength. */
function makeRecord(
  season: Season,
  header: MatchRecord['header'],
  strength: number,
  rnd: () => number,
): MatchRecord {
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)]
  // Each phase's time window, e.g. auto 0-15, teleop 15-150.
  let at = 0
  const windows = season.phases.map((p) => {
    const w = { id: p.id, from: at, to: at + p.durationSec }
    at += p.durationSec
    return w
  })
  const log: LoggedAction[] = []
  const scoring = season.actions.filter((a) => a.kind === 'tap' && a.points)
  const others = season.actions.filter((a) => a.kind === 'tap' && !a.points)
  const holds = season.actions.filter((a) => a.kind === 'hold')
  const form = clamp(strength + (rnd() - 0.5) * 0.5, 0, 1) // good and bad days

  windows.forEach((w, i) => {
    const inPhase = scoring.filter((a) => a.phases.includes(w.id))
    if (!inPhase.length) return
    // Fewer pieces in auto, many in teleop; strong robots score more often.
    const length = w.to - w.from
    const count = Math.round((length / (i === 0 ? 10 : 18)) * (0.2 + form * 1.3) * (0.7 + rnd() * 0.6))
    for (let k = 0; k < count; k++) {
      const t = w.from + ((k + 0.5 + (rnd() - 0.5) * 0.6) * length) / Math.max(1, count)
      // Strong robots prefer the higher-value action.
      const sorted = [...inPhase].sort((a, b) => (b.points?.[w.id] ?? 0) - (a.points?.[w.id] ?? 0))
      const action = rnd() < 0.4 + form * 0.5 ? sorted[0] : pick(sorted)
      log.push({ action: action.id, phase: w.id, t: Math.round(clamp(t, w.from, w.to - 0.1) * 10) / 10 })
    }
    for (const other of others.filter((a) => a.phases.includes(w.id))) {
      const n = Math.round(rnd() * (count / 3 + 1) * (other.id.includes('miss') || other.id.includes('drop') ? 1 - form : 1))
      for (let k = 0; k < n; k++) log.push({ action: other.id, phase: w.id, t: Math.round((w.from + rnd() * length) * 10) / 10 })
    }
    // Weaker robots sometimes play defense in the later phases.
    for (const hold of holds.filter((a) => a.phases.includes(w.id))) {
      if (rnd() < 0.35 * (1 - form)) {
        const dur = Math.round(Math.min(length - 1, 8 + rnd() * 30) * 10) / 10
        log.push({ action: hold.id, phase: w.id, t: Math.round((w.from + rnd() * (length - dur)) * 10) / 10, dur })
      }
    }
  })
  log.sort((a, b) => a.t - b.t)

  // Endgame: best option for strong robots, sometimes a failed try (0 points but not "none").
  const options = [...season.endgame].sort((a, b) => a.points - b.points)
  let endgame: string | undefined
  if (options.length) {
    const roll = rnd()
    const top = options[options.length - 1]
    const fail = options.find((o) => o.points === 0 && /fail/i.test(o.id))
    if (roll < form * 0.9) endgame = top.id
    else if (fail && roll < form * 0.9 + 0.12) endgame = fail.id
    else endgame = options[Math.floor(rnd() * Math.max(1, options.length - 1))].id
  }

  // Tags: the first level tag follows strength (1-4), other level tags are random-ish,
  // yes/no tags are rare (breakdowns rarer than other notes).
  const tags: MatchRecord['tags'] = {}
  let firstLevel = true
  for (const tag of season.tags) {
    if (tag.kind === 'level') {
      const base = firstLevel ? 1 + form * 3 : 1 + rnd() * 3
      tags[tag.id] = clamp(Math.round(base + (rnd() - 0.5)), 1, 4)
      firstLevel = false
    } else if (rnd() < (tag.category === 'Broken' ? 0.03 * (1.5 - form) : 0.07)) tags[tag.id] = true
  }

  const incap: MatchRecord['incap'] = []
  if (rnd() < 0.06 + 0.06 * (1 - form)) {
    const start = Math.round((20 + rnd() * 100) * 10) / 10
    incap.push({ start, end: Math.round((start + 5 + rnd() * 25) * 10) / 10 })
  }

  const record: MatchRecord = { header, log, incap, noShow: false, endgame, tags, notes: '' }
  if (season.start) {
    record.start = pick(season.start.positions).id
    if (season.start.preload) record.preload = rnd() < 0.85
  }
  return record
}

const NOTES = ['Fast cycles', 'Good driver, smooth', 'Slow intake', 'Played defense most of the match', 'Lost comms for a bit', 'Very consistent']

export function generateTestData(schedule: ScheduledMatch[], season: Season, opts: TestDataOptions): TestData {
  const rnd = seededRandom(opts.seed ?? 6083)
  const strengths = teamStrengths(schedule, rnd)
  const lastPlayed = opts.playedUpTo ?? Infinity
  const sorted = [...schedule].sort((a, b) => a.matchNumber - b.matchNumber)
  const rotation = buildRotation(sorted, opts.roster, { shiftLength: 10 })
  const scoutOf = new Map<string, string>()
  if (rotation.ok) for (const a of rotation.assignments) scoutOf.set(`${a.matchNumber}|${a.station}`, a.scoutName)

  const records: MatchRecord[] = []
  let conflictPlanted = false
  let typoPlanted = false
  const nextSchedule = sorted.map((m) => {
    // Matches after the cut-off become "not played yet" so predictions show for them.
    if (m.matchNumber > lastPlayed || !m.played) {
      const { score: _score, breakdown: _breakdown, ...rest } = m
      return { ...rest, played: false }
    }
    const inMatch: MatchRecord[] = []
    STATIONS.forEach((station: Station, i) => {
      const teamNumber = m.teams[station]
      const scoutName = scoutOf.get(`${m.matchNumber}|${station}`) ?? opts.roster[i % opts.roster.length] ?? `Scout ${i + 1}`
      const header = { eventKey: opts.eventKey, matchNumber: m.matchNumber, teamNumber, station, scoutName, practice: false }
      // About 1 in 60 robots is a no-show.
      if (rnd() < 1 / 60) {
        inMatch.push({ header, log: [], incap: [], noShow: true, tags: {}, notes: 'Robot never came out' })
        return
      }
      const r = makeRecord(season, header, strengths.get(teamNumber) ?? 0.5, rnd)
      if (rnd() < 0.12) r.notes = NOTES[Math.floor(rnd() * NOTES.length)]
      if (rnd() < 0.03) r.review = true
      if (rnd() < 0.03) r.mistake = 'Tapped high instead of low once'
      inMatch.push(r)
    })
    records.push(...inMatch)

    // One conflict: a second scout also entered red1's team in the first played match.
    if (!conflictPlanted && opts.roster.length > 0) {
      conflictPlanted = true
      const copy = structuredClone(inMatch[0])
      const other = opts.roster.find((n) => !inMatch.some((r) => r.header.scoutName === n)) ?? 'Extra scout'
      copy.header = { ...copy.header, scoutName: other }
      copy.log = copy.log.slice(0, Math.max(0, copy.log.length - 2))
      records.push(copy)
    }

    // A second conflict: in the next played match, blue2's scout typed blue1's team number.
    if (conflictPlanted && !typoPlanted && inMatch.length === 6 && inMatch[0] !== records[0]) {
      typoPlanted = true
      const blue2 = inMatch[4]
      blue2.header = { ...blue2.header, teamNumber: m.teams.blue1 }
    }

    // The season's TBA check numbers come from what really happened (the records as made).
    const breakdown = { red: { ...(m.breakdown?.red ?? {}) }, blue: { ...(m.breakdown?.blue ?? {}) } }
    for (const color of ['red', 'blue'] as const) {
      const alliance = inMatch.filter((r) => r.header.station.startsWith(color))
      for (const check of season.tbaChecks) {
        let total = 0
        for (const r of alliance)
          for (const part of check.sum) total += r.log.filter((a) => a.action === part.action && (!part.phase || a.phase === part.phase)).length
        breakdown[color][check.tbaKey] = total
      }
      // Then, in about 1 alliance in 10, one scout miscounts an action by 1-3, like a real
      // missed or double tap, so Fix counts can bring every check back in line.
      const cells = correctionCells(season, season.tbaChecks.map((c) => c.id))
      const scouted = alliance.filter((r) => !r.noShow)
      if (cells.length && scouted.length && rnd() < 0.1) {
        const r = scouted[Math.floor(rnd() * scouted.length)]
        const cell = cells[Math.floor(rnd() * cells.length)]
        const now = r.log.filter((a) => a.action === cell.action && a.phase === cell.phase).length
        const wrong = Math.max(0, now + (rnd() < 0.5 && now > 0 ? -1 : 1) * (1 + Math.floor(rnd() * 3)))
        const fixed = setActionCount(r, season, cell.action, cell.phase, wrong)
        r.log = fixed.log
      }
    }
    return { ...m, breakdown }
  })
  return { records, schedule: nextSchedule }
}
