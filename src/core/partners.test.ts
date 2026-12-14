// Tests: partner check ("Our matches"): our upcoming matches, and each team's reliability report.
import { describe, expect, it } from 'vitest'
import { matchesTogether, ourMatches, reliability } from './partners'
import type { ScheduledMatch } from './tba'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'

const m = (n: number, red: number[], blue: number[], played = false): ScheduledMatch => ({
  matchNumber: n,
  teams: { red1: red[0], red2: red[1], red3: red[2], blue1: blue[0], blue2: blue[1], blue3: blue[2] },
  played,
})
const schedule = [m(1, [6083, 1, 2], [3, 4, 5], true), m(2, [7, 8, 9], [6083, 3, 10]), m(3, [11, 12, 13], [14, 15, 16])]

describe('ourMatches', () => {
  it('lists our unplayed matches with partners and opponents', () => {
    expect(ourMatches(schedule, 6083)).toEqual([{ match: 2, alliance: 'blue', partners: [3, 10], opponents: [7, 8, 9] }])
  })
})

describe('matchesTogether', () => {
  it('marks every match with us as partner or opponent', () => {
    expect(matchesTogether(schedule, 6083, 3)).toEqual([
      { match: 1, relation: 'opponent' },
      { match: 2, relation: 'partner' },
    ])
  })
})

describe('reliability', () => {
  it('collects broken tags, no-shows, incap and endgame per match', () => {
    const records = [
      makeRecord(3, 1, 0, 'blue1', { tags: { died: true, dead_battery: true }, incap: [{ start: 50, end: 80 }], endgame: 'climb_fail' }),
      makeRecord(3, 4, 0, 'red1', { noShow: true, log: [] }),
      makeRecord(3, 6, 0, 'red1', { endgame: 'climb' }),
    ]
    expect(reliability(records, demoSeason, 3)).toEqual({
      broken: [
        { tag: 'died', label: 'Died on field', matches: [1] },
        { tag: 'dead_battery', label: 'Dead battery', matches: [1] },
      ],
      noShows: [4],
      incap: [{ match: 1, sec: 30 }],
      endgame: [
        { match: 1, label: 'Climb failed' },
        { match: 6, label: 'Climb' },
      ],
    })
  })
})
