// Tests: Statbotics import (their match predictions) and the accuracy comparison with ours.
import { describe, expect, it, vi } from 'vitest'
import { compareAccuracy, fetchStatbotics, parseStatbotics } from './statbotics'
import type { ScheduledMatch } from './tba'

const sbMatch = (n: number, level: string, red: number, blue: number, win: number) => ({
  key: `2027demo_${level}${n}`,
  comp_level: level,
  match_number: n,
  pred: { winner: red > blue ? 'red' : 'blue', red_win_prob: win, red_score: red, blue_score: blue },
})

const teams = { red1: 1, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 }

describe('parseStatbotics', () => {
  it('keeps qualification predictions by match number, rounded', () => {
    const out = parseStatbotics([sbMatch(1, 'qm', 80.456, 60.1, 0.7234), sbMatch(1, 'sf', 1, 2, 0.1)])
    expect(out).toEqual({ 1: { red: 80.5, blue: 60.1, redWin: 0.72 } })
  })

  it('rejects text that is not a Statbotics match list', () => {
    expect(() => parseStatbotics({ hello: 1 })).toThrow()
  })
})

describe('fetchStatbotics', () => {
  it('asks the v3 API for the event qualification matches', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([sbMatch(2, 'qm', 50, 40, 0.6)])))
    const out = await fetchStatbotics('2027demo', fetchFn as unknown as typeof fetch)
    expect(fetchFn).toHaveBeenCalledWith('https://api.statbotics.io/v3/matches?event=2027demo&elim=false&limit=1000')
    expect(out[2].redWin).toBe(0.6)
  })
})

describe('compareAccuracy', () => {
  it('counts played matches where each source picked the winner', () => {
    const schedule: ScheduledMatch[] = [
      { matchNumber: 1, teams, played: true, score: { red: 50, blue: 30 } },
      { matchNumber: 2, teams, played: true, score: { red: 20, blue: 40 } },
      { matchNumber: 3, teams, played: false },
    ]
    const ours = { 1: 0.8, 2: 0.7, 3: 0.5 } // right, wrong
    const sb = { 1: { red: 1, blue: 0, redWin: 0.6 }, 2: { red: 0, blue: 1, redWin: 0.3 } } // right, right
    expect(compareAccuracy(schedule, (m) => ours[m.matchNumber as 1 | 2 | 3], sb)).toEqual({ played: 2, ours: 1, statbotics: 2, both: 2 })
  })
})
