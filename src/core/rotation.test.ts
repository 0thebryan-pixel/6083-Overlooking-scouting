// Tests: building the scout rotation (who watches which robot each match) from the schedule.
import { describe, expect, it } from 'vitest'
import { buildRotation } from './rotation'
import { STATIONS } from './match'
import type { ScheduledMatch } from './tba'

const match = (n: number, teams: number[]): ScheduledMatch => ({
  matchNumber: n,
  teams: Object.fromEntries(STATIONS.map((s, i) => [s, teams[i]])) as ScheduledMatch['teams'],
  played: false,
})

// 40 matches cycling through 24 teams, like a small event.
const schedule = Array.from({ length: 40 }, (_, i) =>
  match(i + 1, Array.from({ length: 6 }, (_, j) => ((i * 7 + j * 5) % 24) + 1)),
)
const roster = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

describe('buildRotation', () => {
  it('gives every robot in every match exactly one different scout', () => {
    const r = buildRotation(schedule, roster, { shiftLength: 10 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    for (const m of schedule) {
      const rows = r.assignments.filter((a) => a.matchNumber === m.matchNumber)
      expect(rows.map((a) => a.station).sort()).toEqual([...STATIONS].sort())
      expect(new Set(rows.map((a) => a.scoutName)).size).toBe(6)
      for (const a of rows) expect(a.teamNumber).toBe(m.teams[a.station])
    }
  })

  it('keeps the same 6 scouts for a whole shift and rests everyone fairly', () => {
    const r = buildRotation(schedule, roster, { shiftLength: 10 })
    if (!r.ok) throw new Error(r.error)
    const shiftScouts = (from: number) =>
      new Set(r.assignments.filter((a) => a.matchNumber >= from && a.matchNumber < from + 10).map((a) => a.scoutName))
    for (const from of [1, 11, 21, 31]) expect(shiftScouts(from).size).toBe(6)
    const worked = roster.map((name) => r.assignments.filter((a) => a.scoutName === name).length)
    expect(Math.max(...worked) - Math.min(...worked)).toBeLessThanOrEqual(10)
    expect(Math.min(...worked)).toBeGreaterThan(0)
  })

  it('spreads each scout across many different robots', () => {
    const same = ['1', '2', '3', '4', '5', '6'].map(Number)
    const sixMatches = Array.from({ length: 6 }, (_, i) => match(i + 1, same))
    const r = buildRotation(sixMatches, roster.slice(0, 6), { shiftLength: 10 })
    if (!r.ok) throw new Error(r.error)
    for (const name of roster.slice(0, 6)) {
      const teams = r.assignments.filter((a) => a.scoutName === name).map((a) => a.teamNumber)
      expect(new Set(teams).size).toBe(6)
    }
  })

  it('refuses a roster with fewer than 6 scouts', () => {
    expect(buildRotation(schedule, ['A', 'B'], { shiftLength: 10 })).toEqual({
      ok: false,
      error: 'Need at least 6 scouts, roster has 2',
    })
  })

  it('is the same every time for the same input', () => {
    expect(buildRotation(schedule, roster, { shiftLength: 10 })).toEqual(buildRotation(schedule, roster, { shiftLength: 10 }))
  })
})
