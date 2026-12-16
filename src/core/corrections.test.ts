// Tests: hand corrections to counts after a mismatch with TBA.
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { correctionCells, countOf, setActionCount } from './corrections'
import { summarize } from './match'

describe('setActionCount', () => {
  it('removes the latest taps of that action in that phase', () => {
    const r = makeRecord(1, 1, 4)
    const fixed = setActionCount(r, demoSeason, 'score_high', 'teleop', 1)
    expect(countOf(fixed, 'score_high', 'teleop')).toBe(1)
    expect(fixed.log[0].t).toBe(20)
  })

  it('adds taps in the right phase so points follow', () => {
    const r = makeRecord(1, 1, 0)
    const fixed = setActionCount(r, demoSeason, 'score_high', 'auto', 2)
    expect(countOf(fixed, 'score_high', 'auto')).toBe(2)
    expect(summarize(fixed, demoSeason)['points.auto']).toBe(12)
    expect(fixed.log.every((a) => a.t < 15)).toBe(true)
  })

  it('never goes below zero and leaves the record alone when nothing changes', () => {
    const r = makeRecord(1, 1, 2)
    expect(countOf(setActionCount(r, demoSeason, 'score_high', 'teleop', -3), 'score_high', 'teleop')).toBe(0)
    expect(setActionCount(r, demoSeason, 'score_high', 'teleop', 2)).toBe(r)
  })
})

describe('correctionCells', () => {
  it('lists each action and phase the failing checks add up, once', () => {
    expect(correctionCells(demoSeason, ['high', 'auto_high']).map((c) => c.label)).toEqual(['Score high · Auto', 'Score high · Teleop', 'Score high · Endgame'])
    expect(correctionCells(demoSeason, ['low']).map((c) => c.label)).toEqual(['Score low · Auto', 'Score low · Teleop', 'Score low · Endgame'])
  })
})
