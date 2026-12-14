// Tests: checking scouted alliance totals against TBA's official score breakdown.
import { describe, expect, it } from 'vitest'
import { scoutErrorCounts, validateEvent } from './validation'
import { STATIONS, type Station } from './match'
import type { ScheduledMatch } from './tba'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'

const teams = Object.fromEntries(STATIONS.map((s, i) => [s, 100 + i])) as Record<Station, number>
const played = (n: number, redHigh: number, blueHigh: number): ScheduledMatch => ({
  matchNumber: n,
  teams,
  played: true,
  breakdown: {
    red: { highCount: redHigh, lowCount: 0, autoHighCount: 0 },
    blue: { highCount: blueHigh, lowCount: 0, autoHighCount: 0 },
  },
})
const fullMatch = (n: number, highs: number[]) => STATIONS.map((s, i) => makeRecord(teams[s], n, highs[i], s))

describe('validateEvent', () => {
  it('passes when the scouted totals match TBA', () => {
    const [m] = validateEvent(fullMatch(1, [1, 2, 3, 0, 0, 4]), [played(1, 6, 4)], demoSeason)
    expect(m.status).toBe('ok')
    expect(m.alliances.red.checks.find((c) => c.id === 'high')).toMatchObject({ scouted: 6, official: 6, diff: 0, ok: true })
  })

  it('flags a mismatch with the difference and the scouts on that alliance', () => {
    const [m] = validateEvent(fullMatch(1, [1, 2, 3, 0, 0, 4]), [played(1, 8, 4)], demoSeason)
    expect(m.status).toBe('mismatch')
    expect(m.alliances.red.checks.find((c) => c.id === 'high')).toMatchObject({ scouted: 6, official: 8, diff: -2, pct: 25, ok: false })
    expect(m.maxPct).toBe(25)
    expect(m.alliances.red.scouts).toEqual(['A'])
    expect(m.alliances.blue.checks.every((c) => c.ok)).toBe(true)
  })

  it('allows a difference within the tolerance %', () => {
    // 6 scouted vs 8 official is 25% off: flagged at 20%, fine at 30%.
    expect(validateEvent(fullMatch(1, [1, 2, 3, 0, 0, 4]), [played(1, 8, 4)], demoSeason, 20)[0].status).toBe('mismatch')
    expect(validateEvent(fullMatch(1, [1, 2, 3, 0, 0, 4]), [played(1, 8, 4)], demoSeason, 30)[0].status).toBe('ok')
  })

  it('lists scout self-reported mistakes and review flags per alliance', () => {
    const records = fullMatch(1, [1, 2, 3, 0, 0, 4])
    records[0] = { ...records[0], mistake: 'missed two shots', header: { ...records[0].header, scoutName: 'Amy' } }
    records[4] = { ...records[4], review: true }
    const [m] = validateEvent(records, [played(1, 6, 4)], demoSeason)
    expect(m.alliances.red.mistakes).toEqual([{ scout: 'Amy', team: 100, note: 'missed two shots' }])
    expect(m.alliances.blue.reviews).toEqual([104])
  })

  it('reports missing stations instead of a false mismatch', () => {
    const records = fullMatch(1, [1, 2, 3, 0, 0, 4]).filter((r) => r.header.station !== 'red2')
    const [m] = validateEvent(records, [played(1, 6, 4)], demoSeason)
    expect(m.status).toBe('incomplete')
    expect(m.alliances.red.missing).toEqual(['red2'])
  })

  it('marks matches TBA has not scored yet as waiting', () => {
    const [m] = validateEvent(fullMatch(2, [0, 0, 0, 0, 0, 0]), [{ matchNumber: 2, teams, played: false }], demoSeason)
    expect(m.status).toBe('waiting')
  })

  it('ignores disabled records', () => {
    const records = fullMatch(1, [1, 2, 3, 0, 0, 4]).map((r) => ({ ...r, disabled: true }))
    expect(validateEvent(records, [played(1, 6, 4)], demoSeason)[0].status).toBe('incomplete')
  })

  it('ignores practice records', () => {
    const records = fullMatch(1, [1, 2, 3, 0, 0, 4]).map((r) => ({ ...r, header: { ...r.header, practice: true } }))
    expect(validateEvent(records, [played(1, 6, 4)], demoSeason)[0].status).toBe('incomplete')
  })
})

describe('scoutErrorCounts', () => {
  it('counts flagged alliances per scout, most first', () => {
    const recs = [
      ...fullMatch(1, [1, 2, 3, 0, 0, 4]).map((r, i) => ({ ...r, header: { ...r.header, scoutName: i < 3 ? 'Red' : 'Blue' } })),
      ...fullMatch(2, [1, 2, 3, 0, 0, 4]).map((r, i) => ({ ...r, header: { ...r.header, scoutName: i < 3 ? 'Red' : 'Blue' } })),
    ]
    const v = validateEvent(recs, [played(1, 8, 4), played(2, 9, 5)], demoSeason)
    expect(scoutErrorCounts(v)).toEqual([
      { scout: 'Red', flagged: 2, matches: [1, 2] },
      { scout: 'Blue', flagged: 1, matches: [2] },
    ])
  })
})
