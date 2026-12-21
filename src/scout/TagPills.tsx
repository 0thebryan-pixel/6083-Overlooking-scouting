// Front-end: finish-screen tag inputs in the style of 1678's tag pills. A level tag is a row of
// four pills (1 Poor .. 4 Great): unpicked pills are grey outlines, the picked one fills solid in
// its level colour (red, orange, yellow, green) with bold white text. A yes/no tag is a single
// pill that fills solid when on: orange, or blue for tags the season marks as highlight. Built on Chakra
// RadioGroup / Checkbox so they stay keyboard and screen reader friendly.
import { Checkbox, chakra, RadioGroup } from '@chakra-ui/react'
import type { TagDef } from '../core/season'
import { LEVEL_PALETTE, tagPalette } from '../hub/parts'
import type { MessageKey } from '../i18n/i18n'
import { useLang } from '../i18n/LangContext'

const pill = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minH: '11',
  px: '2',
  gap: '1.5',
  whiteSpace: 'nowrap',
  rounded: 'full',
  borderWidth: '2px',
  fontSize: { base: 'sm', sm: 'md' },
  cursor: 'pointer',
  userSelect: 'none',
  transition: 'background 0.1s, color 0.1s',
} as const

/**
 * A picked pill: solid colour, bold white text. Yellow, orange and green use their 700 shade so
 * white text passes WCAG AA (4.5:1): the 600 shades only reach 2.9:1 (yellow), 3.6:1 (orange)
 * and 3.3:1 (green). Red and blue solids already pass.
 */
const DEEP: Record<string, string> = { yellow: 'yellow.700', orange: 'orange.700', green: 'green.700' }
const picked = (c: string) => {
  const bg = DEEP[c] ?? `${c}.solid`
  return { bg, borderColor: bg, color: 'white', fontWeight: 'bold' } as const
}

const off = { borderColor: 'border.emphasized', color: 'fg.muted', bg: 'transparent', fontWeight: 'normal' } as const

export function LevelPills({ tag, value, onChange }: { tag: TagDef; value?: number; onChange: (n: number) => void }) {
  const { t } = useLang()
  return (
    <RadioGroup.Root value={value === undefined ? null : String(value)} onValueChange={(e) => e.value && onChange(Number(e.value))} aria-label={tag.label} w="full">
      {/* Four in a row; two rows of two below 360 px, where "4 Great" was cut off at the edge. */}
      <chakra.div className="level-grid">
        {[1, 2, 3, 4].map((n) => {
          const on = value === n
          const c = LEVEL_PALETTE[n]
          return (
            <RadioGroup.Item key={n} value={String(n)} className="press" {...pill} {...(on ? picked(c) : off)} minW="0" _focusVisible={{ outline: '2px solid', outlineColor: 'colorPalette.focusRing' }}>
              <RadioGroup.ItemHiddenInput />
              {!on && <chakra.span w="2" h="2" rounded="full" bg={`${c}.solid`} flexShrink="0" aria-hidden />}
              <RadioGroup.ItemText>
                {n} {t(`level${n}` as MessageKey)}
              </RadioGroup.ItemText>
            </RadioGroup.Item>
          )
        })}
      </chakra.div>
    </RadioGroup.Root>
  )
}

export function BoolPill({ tag, checked, onChange }: { tag: TagDef; checked: boolean; onChange: (on: boolean) => void }) {
  const c = tagPalette(tag)
  return (
    <Checkbox.Root className="press" checked={checked} onCheckedChange={(e) => onChange(e.checked === true)} {...pill} {...(checked ? picked(c) : off)} px="4">
      <Checkbox.HiddenInput />
      {!checked && <chakra.span w="2" h="2" rounded="full" bg={`${c}.solid`} flexShrink="0" aria-hidden />}
      <Checkbox.Label fontWeight="inherit" fontSize="inherit">
        {tag.label}
      </Checkbox.Label>
      <chakra.span srOnly>{checked ? '✓' : ''}</chakra.span>
    </Checkbox.Root>
  )
}
