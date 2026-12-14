// Tests: simple match score predictions from each team's average points.
import { describe, expect, it } from 'vitest'
import { normalCdf, predictMatch, predictRp } from './predict'
import { teamStats } from './stats'
import { STATIONS, type Station } from './match'
import type { ScheduledMatch } from './tba'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'

const teams = Object.fromEntries(STATIONS.map((s, i) => [s, 100 + i])) as Record<Station, number>
const match: ScheduledMatch = { matchNumber: 9, teams, played: false }

describe('predictMatch', () => {
  it('adds up each alliance’s average points and picks the favourite', () => {
    // teleop high = 4 points each; park = 2 endgame points
    const stats = teamStats(
      [makeRecord(100, 1, 5), makeRecord(101, 1, 0), makeRecord(102, 1, 0), makeRecord(103, 1, 1), makeRecord(104, 1, 1), makeRecord(105, 1, 1)],
      demoSeason,
    )
    const p = predictMatch(match, stats)
    expect(p.red).toBe(26)
    expect(p.blue).toBe(18)
    expect(p.favourite).toBe('red')
    expect(p.unknownTeams).toEqual([])
  })

  it('lists teams with no data and counts them as 0', () => {
    const p = predictMatch(match, teamStats([makeRecord(100, 1, 5)], demoSeason))
    expect(p.red).toBe(22)
    expect(p.unknownTeams).toEqual([101, 102, 103, 104, 105])
  })

  it('calls it even when the totals tie', () => {
    expect(predictMatch(match, []).favourite).toBe('even')
    expect(predictMatch(match, []).redWin).toBe(0.5)
  })

  it('gives a win chance from averages and spread', () => {
    // Red teams vary (SD > 0), blue are steady; red is ahead on average.
    const recs = [
      ...[100, 101, 102].flatMap((t) => [makeRecord(t, 1, 2), makeRecord(t, 2, 6)]),
      ...[103, 104, 105].flatMap((t) => [makeRecord(t, 1, 3), makeRecord(t, 2, 3)]),
    ]
    const p = predictMatch(match, teamStats(recs, demoSeason))
    expect(p.redWin).toBeGreaterThan(0.6)
    expect(p.redWin).toBeLessThan(1)
  })

  it('is never fully certain, even after one match each with no spread yet', () => {
    const recs = [makeRecord(100, 1, 5), makeRecord(103, 1, 1)]
    const p = predictMatch(match, teamStats(recs, demoSeason))
    expect(p.redWin).toBeGreaterThan(0.9)
    expect(p.redWin).toBeLessThanOrEqual(0.99)
  })

  it('still says 50% when it knows nothing', () => {
    expect(predictMatch(match, []).redWin).toBe(0.5)
  })
})

describe('normalCdf', () => {
  it('matches known values', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 4)
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3)
    expect(normalCdf(-1)).toBeCloseTo(0.1587, 3)
  })
})

describe('predictRp', () => {
  it('predicts a bonus RP when the alliance reaches 90% of the threshold', () => {
    // demo bonus: 100+ alliance points. Red: 3 x 34 = 102 points; blue: 3 x 6 = 18.
    const recs = [100, 101, 102].map((t) => makeRecord(t, 1, 8)).concat([103, 104, 105].map((t) => makeRecord(t, 1, 1)))
    const rp = predictRp(match, teamStats(recs, demoSeason), demoSeason)
    expect(rp.red.bonus).toEqual(['big_score'])
    expect(rp.blue.bonus).toEqual([])
    expect(rp.red.expected).toBeCloseTo(3 + 1, 1)
    expect(rp.blue.expected).toBeCloseTo(0, 1)
  })
})
