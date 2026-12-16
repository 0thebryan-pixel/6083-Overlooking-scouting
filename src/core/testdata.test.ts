// Tests: the fake event data generator used to try the hub before real scouting.
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { suggestConflictFix } from './conflicts'
import { recordsFromCsv, recordsToCsv } from './csv'
import { encodeRecord, decodeRecord } from './qr'
import { findConflicts } from './records'
import { teamStats } from './stats'
import { generateTestData } from './testdata'
import type { ScheduledMatch } from './tba'
import { validateEvent } from './validation'

// 12 teams, 20 played matches. Teams 1-6 always sit on red, which always scores 150; blue scores 40.
const teams = Array.from({ length: 12 }, (_, i) => i + 1)
const schedule: ScheduledMatch[] = Array.from({ length: 20 }, (_, i) => ({
  matchNumber: i + 1,
  teams: { red1: 1 + (i % 6), red2: 1 + ((i + 1) % 6), red3: 1 + ((i + 2) % 6), blue1: 7 + (i % 6), blue2: 7 + ((i + 1) % 6), blue3: 7 + ((i + 2) % 6) },
  played: true,
  score: { red: 150, blue: 40 },
}))
const roster = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
const gen = (over = {}) => generateTestData(schedule, demoSeason, { eventKey: '2026test', roster, ...over })

describe('generateTestData', () => {
  it('makes one record per robot per played match, plus two planted conflicts that TBA can help fix', () => {
    const { records } = gen()
    expect(records).toHaveLength(20 * 6 + 1)
    const conflicts = findConflicts(records)
    expect(conflicts).toHaveLength(2)
    const kinds = conflicts.map((g) => suggestConflictFix(g, gen().schedule, records, demoSeason)[0]?.kind)
    expect(kinds.sort()).toEqual(['disable', 'team'])
    expect(records.every((r) => r.header.eventKey === '2026test' && roster.includes(r.header.scoutName))).toBe(true)
  })

  it('gives the same data for the same seed and different data for another seed', () => {
    expect(gen()).toEqual(gen())
    expect(gen({ seed: 2 }).records).not.toEqual(gen().records)
  })

  it('makes teams from high-scoring alliances score more points', () => {
    const stats = teamStats(gen().records, demoSeason)
    const avg = (team: number) => stats.find((s) => s.team === team)!.metrics['points.total'].avg
    const strong = teams.slice(0, 6).map(avg)
    const weak = teams.slice(6).map(avg)
    expect(Math.min(...strong)).toBeGreaterThan(Math.max(...weak))
  })

  it('records survive the QR round trip', () => {
    for (const r of gen().records) {
      const back = decodeRecord(encodeRecord(r, demoSeason), demoSeason)
      expect(back.ok && back.record).toEqual(r)
    }
  })

  it('records survive the backup CSV round trip unchanged', () => {
    const { records } = gen()
    const back = recordsFromCsv(recordsToCsv(records, demoSeason), demoSeason)
    expect(back.ok && back.records).toEqual(records)
  })

  it('writes TBA check numbers so most matches pass and a few are flagged', () => {
    const { records, schedule: s } = gen()
    const results = validateEvent(records, s, demoSeason)
    const mismatches = results.filter((m) => m.status === 'mismatch').length
    expect(mismatches).toBeGreaterThan(0)
    expect(mismatches).toBeLessThan(results.length)
  })

  it('can pretend the event stopped early: later matches lose scores and get no records', () => {
    const { records, schedule: s } = gen({ playedUpTo: 12 })
    expect(s.filter((m) => m.played).map((m) => m.matchNumber)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
    expect(s.find((m) => m.matchNumber === 13)?.score).toBeUndefined()
    expect(Math.max(...records.map((r) => r.header.matchNumber))).toBe(12)
  })
})
