// Tests: current rankings from played matches, and predicted rankings adding expected RP.
import { describe, expect, it } from 'vitest'
import { currentRankings, predictedRankings } from './rankings'
import type { ScheduledMatch } from './tba'
import { teamStats } from './stats'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'

const m = (n: number, red: number[], blue: number[], score?: { red: number; blue: number }, rp?: { red: number; blue: number }): ScheduledMatch => ({
  matchNumber: n,
  teams: { red1: red[0], red2: red[1], red3: red[2], blue1: blue[0], blue2: blue[1], blue3: blue[2] },
  played: !!score,
  score,
  breakdown: rp ? { red: { rp: rp.red }, blue: { rp: rp.blue } } : undefined,
})

describe('currentRankings', () => {
  it('uses TBA rp when present, else win/tie RP from the score', () => {
    const schedule = [m(1, [1, 2, 3], [4, 5, 6], { red: 50, blue: 40 }), m(2, [1, 4, 7], [2, 5, 8], { red: 30, blue: 30 }, { red: 2, blue: 1 })]
    const rows = currentRankings(schedule, demoSeason)
    const one = rows.find((r) => r.team === 1)!
    expect(one).toMatchObject({ played: 2, totalRp: 5, meanRp: 2.5, rank: 2 }) // team 3: 3 RP in 1 match ranks first
    expect(rows.find((r) => r.team === 6)).toMatchObject({ played: 1, totalRp: 0 })
  })
})

describe('current rank tiebreakers', () => {
  it('breaks equal mean RP by average alliance score, then total RP', () => {
    // Teams 1-3 and 11-13 both average 3 RP; 1-3 scored 80 a match, 11-13 scored 60.
    const schedule = [
      m(1, [1, 2, 3], [4, 5, 6], { red: 80, blue: 40 }),
      m(2, [11, 12, 13], [14, 15, 16], { red: 60, blue: 50 }),
      m(3, [11, 12, 13], [24, 25, 26], { red: 60, blue: 50 }),
    ]
    const rows = currentRankings(schedule, demoSeason)
    const rank = (team: number) => rows.find((r) => r.team === team)!.rank
    expect(rank(1)).toBe(1)
    expect(rank(11)).toBe(4)
    expect(rows.find((r) => r.team === 1)).toMatchObject({ avgScore: 80, meanRp: 3 })
    // Teams equal on everything still share a rank.
    expect([rank(1), rank(2), rank(3)]).toEqual([1, 1, 1])
  })
})

describe('predictedRankings', () => {
  it('adds expected RP from unplayed matches and re-ranks', () => {
    const schedule = [m(1, [1, 2, 3], [4, 5, 6], { red: 50, blue: 40 }), m(2, [4, 5, 6], [1, 2, 3])]
    const stats = teamStats([4, 5, 6].map((t) => makeRecord(t, 1, 10)).concat([1, 2, 3].map((t) => makeRecord(t, 1, 0))), demoSeason)
    const rows = predictedRankings(schedule, stats, demoSeason)
    // team 4: 0 now + 0.99 x 3 (win chance is capped at 99%) + 1 bonus (126 >= 90) = 3.97
    // team 1: 3 now + 0.01 x 3 = 3.03
    expect(rows.find((r) => r.team === 4)).toMatchObject({ predictedRp: 3.97, predictedRank: 1 })
    expect(rows.find((r) => r.team === 1)).toMatchObject({ totalRp: 3, predictedRp: 3.03 })
  })
})
