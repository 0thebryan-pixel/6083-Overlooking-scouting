// Tests: scout roster settings (saved per device, resized by count, checked before saving).
import { beforeEach, describe, expect, it } from 'vitest'
import { checkRoster, loadRoster, resizeRoster, saveRoster } from './roster'

describe('roster settings', () => {
  beforeEach(() => localStorage.clear())

  it('falls back to the default roster until one is saved', () => {
    expect(loadRoster(['A', 'B'])).toEqual(['A', 'B'])
    saveRoster(['Amy', 'Ben'])
    expect(loadRoster(['A', 'B'])).toEqual(['Amy', 'Ben'])
  })

  it('grows with numbered placeholder names and shrinks from the end', () => {
    expect(resizeRoster(['Amy', 'Ben'], 4)).toEqual(['Amy', 'Ben', 'Scout 3', 'Scout 4'])
    expect(resizeRoster(['Amy', 'Ben', 'Cal'], 2)).toEqual(['Amy', 'Ben'])
  })

  it('needs at least 6 names, none blank or repeated', () => {
    expect(checkRoster(['a', 'b', 'c', 'd', 'e'])).toBe('tooFew')
    expect(checkRoster(['a', 'b', 'c', 'd', 'e', ' '])).toBe('blank')
    expect(checkRoster(['a', 'b', 'c', 'd', 'e', 'A '])).toBe('duplicate')
    expect(checkRoster(['a', 'b', 'c', 'd', 'e', 'f'])).toBeUndefined()
  })
})
