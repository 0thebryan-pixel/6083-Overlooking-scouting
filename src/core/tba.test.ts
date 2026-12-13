// Tests: turning The Blue Alliance JSON (saved fixture, no network) or a pasted schedule into our schedule.
import { describe, expect, it } from 'vitest'
import { parseScheduleText, parseTbaMatches, parseTbaTeams } from './tba'
import matches from './fixtures/tba-matches.json'

describe('parseTbaMatches', () => {
  it('keeps qualification matches in order with team numbers per station', () => {
    const schedule = parseTbaMatches(matches)
    expect(schedule.map((m) => m.matchNumber)).toEqual([1, 2])
    expect(schedule[1].teams).toEqual({ red1: 6083, red2: 254, red3: 1678, blue1: 971, blue2: 118, blue3: 2056 })
  })

  it('keeps score breakdowns and finished scores, and marks unplayed matches', () => {
    const [m1, m2] = parseTbaMatches(matches)
    expect(m1.breakdown).toBeUndefined()
    expect(m2.breakdown?.red.highCount).toBe(12)
    expect(m1.played).toBe(false)
    expect(m2.played).toBe(true)
  })
})

describe('parseTbaTeams', () => {
  it('reads team numbers and nicknames, sorted', () => {
    expect(
      parseTbaTeams([
        { team_number: 6083, nickname: 'OVERLOOKING' },
        { team_number: 254, nickname: 'The Cheesy Poofs' },
      ]),
    ).toEqual([
      { number: 254, name: 'The Cheesy Poofs' },
      { number: 6083, name: 'OVERLOOKING' },
    ])
  })
})

describe('parseScheduleText', () => {
  it('reads "match red1 red2 red3 blue1 blue2 blue3" lines, with spaces, tabs or commas', () => {
    const r = parseScheduleText('1 254 1678 6083 971 118 2056\n2,1,2,3,4,5,6\n\n')
    expect(r).toEqual({
      ok: true,
      schedule: [
        { matchNumber: 1, teams: { red1: 254, red2: 1678, red3: 6083, blue1: 971, blue2: 118, blue3: 2056 }, played: false },
        { matchNumber: 2, teams: { red1: 1, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 }, played: false },
      ],
    })
  })

  it('reports which line is wrong', () => {
    const r = parseScheduleText('1 254 1678 6083 971 118 2056\n2 1 2 3')
    expect(r).toEqual({ ok: false, error: 'Line 2: need 7 numbers (match + 6 teams)' })
  })
})
