// Tests: simple match score predictions from each team's average points.
import { describe, expect, it } from 'vitest'
import { predictMatch } from './predict'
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
  })
})
