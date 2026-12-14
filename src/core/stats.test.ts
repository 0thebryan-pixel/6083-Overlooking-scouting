// Tests: per-team stats (avg / median / max) from match records, with last-N and practice options.
import { describe, expect, it } from 'vitest'
import { statColumns, teamStats } from './stats'
import type { LoggedAction, MatchRecord } from './match'
import { demoSeason } from '../seasons/demo'

const rec = (team: number, match: number, highs: number, extra: Partial<MatchRecord> = {}, practice = false): MatchRecord => ({
  header: { eventKey: 'e', matchNumber: match, teamNumber: team, station: 'red1', scoutName: 'A', practice },
  log: Array.from({ length: highs }, (_, i): LoggedAction => ({ action: 'score_high', phase: 'teleop', t: 20 + i })),
  incap: [],
  noShow: false,
  tags: {},
  notes: '',
  ...extra,
})

describe('statColumns', () => {
  it('lists points first, then every action, then incap', () => {
    const keys = statColumns(demoSeason).map((c) => c.key)
    expect(keys.slice(0, 4)).toEqual(['points.total', 'points.auto', 'points.teleop', 'points.endgame'])
    expect(keys).toContain('score_high.total')
    expect(keys).toContain('defense.sec')
    expect(keys[keys.length - 1]).toBe('incap.sec')
  })
})

describe('teamStats', () => {
  const records = [rec(254, 1, 2), rec(254, 4, 6), rec(254, 9, 4), rec(254, 12, 10), rec(254, 15, 0), rec(6083, 2, 3)]

  it('computes average, median and max per team', () => {
    const s = teamStats(records, demoSeason).find((t) => t.team === 254)!
    expect(s.matches).toBe(5)
    expect(s.metrics['score_high.total']).toEqual({ avg: 4.4, median: 4, max: 10 })
    expect(s.metrics['points.teleop']).toEqual({ avg: 17.6, median: 16, max: 40 })
  })

  it('uses only the last N matches when asked', () => {
    const s = teamStats(records, demoSeason, { lastN: 4 }).find((t) => t.team === 254)!
    expect(s.matches).toBe(4)
    expect(s.metrics['score_high.total'].avg).toBe(5)
  })

  it('leaves practice records out unless asked', () => {
    const withPractice = [...records, rec(6083, 99, 20, {}, true)]
    expect(teamStats(withPractice, demoSeason).find((t) => t.team === 6083)!.matches).toBe(1)
    expect(teamStats(withPractice, demoSeason, { includePractice: true }).find((t) => t.team === 6083)!.matches).toBe(2)
  })

  it('leaves disabled records out', () => {
    const withDisabled = [...records, rec(6083, 99, 20, { disabled: true })]
    expect(teamStats(withDisabled, demoSeason).find((t) => t.team === 6083)!.matches).toBe(1)
  })

  it('counts no-shows apart and keeps them out of the averages', () => {
    const s = teamStats([rec(1, 1, 4), rec(1, 2, 0, { noShow: true })], demoSeason)[0]
    expect(s.matches).toBe(1)
    expect(s.noShows).toBe(1)
    expect(s.metrics['score_high.total'].avg).toBe(4)
  })

  it('averages two scouts who watched the same robot in the same match', () => {
    const two = [rec(1, 1, 4), { ...rec(1, 1, 6), header: { ...rec(1, 1, 6).header, scoutName: 'B' } }]
    const s = teamStats(two, demoSeason)[0]
    expect(s.matches).toBe(1)
    expect(s.metrics['score_high.total'].avg).toBe(5)
  })

  it('averages level tags and gives yes/no tags as a share of matches', () => {
    const s = teamStats(
      [rec(1, 1, 0, { tags: { driver_skill: 4, tippy: true } }), rec(1, 2, 0, { tags: { driver_skill: 2, tippy: false } })],
      demoSeason,
    )[0]
    expect(s.tags.driver_skill).toBe(3)
    expect(s.tags.tippy).toBe(0.5)
  })

  it('sorts teams by average total points, best first', () => {
    expect(teamStats(records, demoSeason).map((t) => t.team)).toEqual([254, 6083])
  })
})
