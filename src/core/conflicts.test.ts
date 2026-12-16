// Tests: suggested fixes for conflicting entries, based on the TBA schedule and breakdown.
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { suggestConflictFix } from './conflicts'
import { findConflicts } from './records'
import type { ScheduledMatch } from './tba'

const match: ScheduledMatch = {
  matchNumber: 1,
  teams: { red1: 11, red2: 22, red3: 33, blue1: 44, blue2: 55, blue3: 66 },
  played: true,
  score: { red: 50, blue: 40 },
  breakdown: { red: { highCount: 6, lowCount: 0, autoHighCount: 0 }, blue: { highCount: 0, lowCount: 0, autoHighCount: 0 } },
}
const rec = (team: number, station: Parameters<typeof makeRecord>[3], highs: number, scoutName: string) => {
  const r = makeRecord(team, 1, highs, station)
  return { ...r, header: { ...r.header, scoutName } }
}

describe('suggestConflictFix', () => {
  it('suggests the team TBA lists at the station when a scout typed the wrong team', () => {
    const records = [rec(11, 'red1', 2, 'A'), rec(11, 'red2', 2, 'B'), rec(33, 'red3', 2, 'C')]
    const [group] = findConflicts(records)
    const fixes = suggestConflictFix(group, [match], records, demoSeason)
    expect(fixes).toHaveLength(1)
    expect(fixes[0]).toMatchObject({ kind: 'team', record: { header: { scoutName: 'B' } }, header: { teamNumber: 22, station: 'red2' } })
  })

  it('for two entries at the right station, keeps the one closer to TBA counts', () => {
    const records = [rec(11, 'red1', 2, 'A'), rec(11, 'red1', 5, 'B'), rec(22, 'red2', 2, 'C'), rec(33, 'red3', 2, 'D')]
    const [group] = findConflicts(records)
    const fixes = suggestConflictFix(group, [match], records, demoSeason)
    expect(fixes).toHaveLength(1)
    expect(fixes[0]).toMatchObject({ kind: 'disable', record: { header: { scoutName: 'B' } }, keep: { header: { scoutName: 'A' } }, offBy: 3, keepOffBy: 0 })
  })

  it('suggests nothing without a schedule, for practice, or when TBA cannot tell entries apart', () => {
    const records = [rec(11, 'red1', 2, 'A'), rec(11, 'red1', 2, 'B')]
    const [group] = findConflicts(records)
    expect(suggestConflictFix(group, undefined, records, demoSeason)).toEqual([])
    expect(suggestConflictFix(group, [match], records, demoSeason)).toEqual([])
    const practice = records.map((r) => ({ ...r, header: { ...r.header, practice: true } }))
    expect(suggestConflictFix(findConflicts(practice)[0], [match], practice, demoSeason)).toEqual([])
  })
})
