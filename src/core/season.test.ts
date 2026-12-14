// Tests: season config validation (the seam every game-specific feature relies on).
import { describe, expect, it } from 'vitest'
import { validateSeason, type Season } from './season'
import { demoSeason } from '../seasons/demo'

const clone = (s: Season): Season => structuredClone(s)

describe('validateSeason', () => {
  it('accepts the demo season', () => {
    expect(validateSeason(demoSeason)).toEqual({ ok: true, season: demoSeason })
  })

  it('rejects two actions with the same QR code', () => {
    const s = clone(demoSeason)
    s.actions[1].code = s.actions[0].code
    const result = validateSeason(s)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join('\n')).toMatch(/duplicate code/i)
  })

  it('rejects an action that points at a phase that does not exist', () => {
    const s = clone(demoSeason)
    s.actions[0].phases = ['overtime']
    const result = validateSeason(s)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join('\n')).toMatch(/unknown phase "overtime"/)
  })

  it('rejects QR codes that are not 1-2 letters or digits', () => {
    const s = clone(demoSeason)
    s.actions[0].code = 'a~'
    const result = validateSeason(s)
    expect(result.ok).toBe(false)
  })

  it('rejects a TBA check that sums an unknown action', () => {
    const s = clone(demoSeason)
    s.tbaChecks[0].sum = [{ action: 'nope' }]
    const result = validateSeason(s)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join('\n')).toMatch(/unknown action "nope"/)
  })

  it('rejects duplicate endgame or tag ids', () => {
    const s = clone(demoSeason)
    s.tags.push({ ...s.tags[0] })
    expect(validateSeason(s).ok).toBe(false)
  })

  it('rejects a pick-list weight for a metric that does not exist', () => {
    const s = clone(demoSeason)
    s.pickWeights = { 'nope.total': 1 }
    const result = validateSeason(s)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.join('\n')).toMatch(/unknown metric "nope.total"/)
  })

  it('rejects a ranking bonus on an unknown metric', () => {
    const s = clone(demoSeason)
    s.ranking = { win: 3, tie: 1, bonus: [{ id: 'b', label: 'Bonus', metric: 'nope.total', threshold: 10, rp: 1 }] }
    expect(validateSeason(s)).toMatchObject({ ok: false, errors: ['Ranking bonus "b" uses unknown metric "nope.total"'] })
  })

  it('rejects duplicate start position ids', () => {
    const s = clone(demoSeason)
    s.start = { preload: true, positions: [{ id: 'a', label: '1', x: 0, y: 0, w: 10, h: 10 }, { id: 'a', label: '2', x: 0, y: 20, w: 10, h: 10 }] }
    expect(validateSeason(s)).toMatchObject({ ok: false, errors: ['Duplicate id "a" in start positions'] })
  })
})
