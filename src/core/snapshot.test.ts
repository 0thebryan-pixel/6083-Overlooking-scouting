// Tests: read-only data snapshot QR (team averages + our upcoming matches) for any teammate phone.
import { describe, expect, it } from 'vitest'
import { buildSnapshot, decodeSnapshot, encodeSnapshot } from './snapshot'
import { teamStats } from './stats'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import type { ScheduledMatch } from './tba'

const schedule: ScheduledMatch[] = [
  { matchNumber: 1, played: true, teams: { red1: 6083, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 } },
  { matchNumber: 7, played: false, teams: { red1: 1, red2: 2, red3: 3, blue1: 6083, blue2: 5, blue3: 254 } },
  { matchNumber: 8, played: false, teams: { red1: 1, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 } },
]

describe('snapshot', () => {
  const stats = teamStats([makeRecord(254, 1, 3), makeRecord(6083, 1, 5)], demoSeason)
  const snap = buildSnapshot({ eventKey: '2027demo', createdAt: '2027-03-12T10:00:00.000Z', stats, schedule, season: demoSeason, ourTeam: 6083 })

  it('keeps every team’s averages and only our unplayed matches', () => {
    expect(snap.teams.map((t) => t.team)).toEqual([6083, 254])
    expect(snap.teams[0].values[snap.columns.indexOf('points.total')]).toBe(22)
    expect(snap.ourMatches.map((m) => m.matchNumber)).toEqual([7])
  })

  it('round-trips through the QR text', () => {
    expect(decodeSnapshot(encodeSnapshot(snap))).toEqual({ ok: true, snapshot: snap })
  })

  it('rejects other QR codes', () => {
    expect(decodeSnapshot('hello').ok).toBe(false)
  })

  it('fits a 40-team event in a few QR frames', () => {
    const many = teamStats(
      Array.from({ length: 40 }, (_, i) => makeRecord(1000 + i, 1, i % 7)),
      demoSeason,
    )
    const big = buildSnapshot({ eventKey: '2027demo', createdAt: '2027-03-12T10:00:00.000Z', stats: many, schedule, season: demoSeason, ourTeam: 6083 })
    expect(encodeSnapshot(big).length).toBeLessThan(1500)
  })
})
