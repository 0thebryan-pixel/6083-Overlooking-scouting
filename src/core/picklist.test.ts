// Tests: pick list scoring with weights, manual order that survives new data, and moving teams.
import { describe, expect, it } from 'vitest'
import { mergeOrder, moveTeam, pickScore, rankTeams, changeSinceLock, mergeWithDividers, moveItem } from './picklist'
import type { TeamStat } from './stats'

const stat = (team: number, auto: number, teleop: number, skill?: number): TeamStat => ({
  team,
  matches: 3,
  noShows: 0,
  starts: {},
  metrics: {
    'points.auto': { avg: auto, median: auto, max: auto, min: auto, sd: 0 },
    'points.teleop': { avg: teleop, median: teleop, max: teleop, min: teleop, sd: 0 },
  },
  tags: skill === undefined ? {} : { driver_skill: skill },
})

describe('pickScore', () => {
  it('adds weighted averages, including tag values', () => {
    expect(pickScore(stat(1, 10, 20, 3), { 'points.auto': 2, 'points.teleop': 1, 'tag.driver_skill': 5 })).toBe(55)
  })
  it('treats missing metrics as 0', () => {
    expect(pickScore(stat(1, 10, 20), { 'tag.driver_skill': 5, 'nope.total': 3 })).toBe(0)
  })
})

describe('rankTeams', () => {
  it('orders teams by score, best first', () => {
    const ranked = rankTeams([stat(1, 0, 10), stat(2, 0, 30), stat(3, 0, 20)], { 'points.teleop': 1 })
    expect(ranked.map((r) => r.team)).toEqual([2, 3, 1])
    expect(ranked[0].score).toBe(30)
  })
})

describe('mergeOrder', () => {
  it('keeps the saved manual order and adds new teams at the end by score', () => {
    expect(mergeOrder([3, 1], [2, 3, 1, 4])).toEqual([3, 1, 2, 4])
  })
  it('drops teams that are no longer in the data', () => {
    expect(mergeOrder([9, 3], [3])).toEqual([3])
  })
})

describe('moveTeam', () => {
  it('moves a team to a new position', () => {
    expect(moveTeam([1, 2, 3, 4], 4, 0)).toEqual([4, 1, 2, 3])
    expect(moveTeam([1, 2, 3, 4], 1, 2)).toEqual([2, 3, 1, 4])
  })
})

describe('dividers and alliance selection', () => {
  it('keeps divider rows where they were and adds new teams at the end', () => {
    expect(mergeWithDividers([1, 'd1', 3], [3, 2, 1])).toEqual([1, 'd1', 3, 2])
  })

  it('moves a row (team or divider) to a new index', () => {
    expect(moveItem([1, 'd1', 3, 2], 'd1', 3)).toEqual([1, 3, 2, 'd1'])
    expect(moveItem([1, 'd1', 3, 2], 2, 0)).toEqual([2, 1, 'd1', 3])
  })

  it('reports how far each team moved since the order was locked (+ = moved up)', () => {
    expect(changeSinceLock([3, 1, 2], [1, 2, 3])).toEqual(new Map([[3, 2], [1, -1], [2, -1]]))
  })

  it('leaves teams not in the locked order out of the change list', () => {
    expect(changeSinceLock([4, 1], [1]).has(4)).toBe(false)
  })
})
