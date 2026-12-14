// Tests: tag counts per team, and the Tags page filter (AND / OR) and sort.
import { describe, expect, it } from 'vitest'
import { filterTeams, sortByTag, tagCounts } from './tags'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'

const r = (team: number, match: number, tags: Record<string, boolean | number>) => makeRecord(team, match, 0, 'red1', { tags })

const records = [
  r(254, 1, { driver_skill: 4, died: true }),
  r(254, 2, { driver_skill: 4, died: false }),
  r(254, 3, { driver_skill: 2 }),
  r(1678, 1, { driver_skill: 3, tippy: true }),
  r(6083, 2, { driver_skill: 4 }),
]

describe('tagCounts', () => {
  it('counts each level of a level tag apart, and yes answers of a yes/no tag, with match numbers', () => {
    const counts = tagCounts(records, demoSeason).get(254)!
    expect(counts).toContainEqual({ tag: 'driver_skill', level: 4, count: 2, matches: [1, 2] })
    expect(counts).toContainEqual({ tag: 'driver_skill', level: 2, count: 1, matches: [3] })
    expect(counts).toContainEqual({ tag: 'died', count: 1, matches: [1] })
  })
})

describe('filterTeams', () => {
  const counts = tagCounts(records, demoSeason)
  it('AND keeps teams with every chip, OR with any', () => {
    const filters = [{ tag: 'driver_skill', level: 4 }, { tag: 'died' }]
    expect(filterTeams(counts, filters, 'and')).toEqual([254])
    expect(filterTeams(counts, filters, 'or')).toEqual([254, 6083])
  })

  it('a chip with no level matches any level', () => {
    expect(filterTeams(counts, [{ tag: 'driver_skill' }], 'and')).toEqual([254, 1678, 6083])
  })
})

describe('sortByTag', () => {
  it('puts the teams with the most of that tag first', () => {
    const counts = tagCounts(records, demoSeason)
    expect(sortByTag([1678, 6083, 254], counts, { tag: 'driver_skill', level: 4 })).toEqual([254, 6083, 1678])
  })
})
