// Tests: translation lookup and that both languages define the same keys.
import { describe, expect, it } from 'vitest'
import { dictionaries, translate } from './i18n'

describe('translate', () => {
  it('returns the Traditional Chinese text', () => {
    expect(translate('zh-TW', 'undo')).toBe('復原')
  })
  it('fills {placeholders}', () => {
    expect(translate('en', 'matchN', { n: 12 })).toBe('Match 12')
  })
  it('defines every English key in Chinese too', () => {
    expect(Object.keys(dictionaries['zh-TW']).sort()).toEqual(Object.keys(dictionaries.en).sort())
  })
})
