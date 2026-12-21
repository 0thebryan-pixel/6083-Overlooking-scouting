// Front-end: scout-screen pieces with motion. PhaseTabs is the Auto / Teleop / End row whose pill
// slides to the current part of the match (so a phase change is hard to miss). FixCountSheet is the
// bottom sheet that springs up when a scout long-presses an action button to type the right count.
import { Button, CloseButton, Drawer, HStack, IconButton, NumberInput, Portal } from '@chakra-ui/react'
import type { RefObject } from 'react'
import { LuCheck, LuMinus, LuPlus } from 'react-icons/lu'
import { useLang } from '../i18n/LangContext'

export function PhaseTabs({ labels, current, ariaLabel, onPick }: { labels: string[]; current: number; ariaLabel: string; onPick: (i: number) => void }) {
  return (
    <div className="phase-tabs" role="tablist" aria-label={ariaLabel} style={{ marginTop: 8 }}>
      <span className="phase-pill" aria-hidden style={{ width: `calc((100% - 8px) / ${labels.length})`, transform: `translateX(${current * 100}%)` }} />
      {labels.map((label, i) => (
        <button key={label} type="button" role="tab" aria-selected={i === current} onClick={() => i !== current && onPick(i)}>
          {label}
        </button>
      ))}
    </div>
  )
}

interface SheetProps {
  label?: string
  value?: string
  inputRef: RefObject<HTMLInputElement | null>
  onSave: () => void
  onClose: () => void
}

/** Highest count the box accepts: stops a typo (e.g. "512" for 12) from adding hundreds of actions. */
export const MAX_COUNT = 999

/** Long-press "fix count" sheet. Typing replaces the number (the box selects it on focus). Opens when `value` is set; −/+ nudge, or type the number. */
export function FixCountSheet({ label, value, inputRef, onSave, onClose }: SheetProps) {
  const { t } = useLang()
  const open = value !== undefined
  return (
    <Drawer.Root open={open} placement="bottom" onOpenChange={(e) => !e.open && onClose()} initialFocusEl={() => inputRef.current}>
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content className="sheet-spring" roundedTop="l3" pb="env(safe-area-inset-bottom)">
            <Drawer.Header>
              <Drawer.Title>
                {t('fixCount')}
                {label ? `: ${label}` : ''}
              </Drawer.Title>
            </Drawer.Header>
            <Drawer.Body>
              {open && (
                <HStack gap="2">
                  <NumberInput.Root min={0} max={MAX_COUNT} defaultValue={value} size="lg" flex="1" display="flex" gap="2">
                    <NumberInput.DecrementTrigger asChild>
                      <IconButton variant="outline" size="lg" aria-label="−1">
                        <LuMinus />
                      </IconButton>
                    </NumberInput.DecrementTrigger>
                    <NumberInput.Input ref={inputRef} inputMode="numeric" onFocus={(e) => e.currentTarget.select()} aria-label={label} textAlign="center" fontSize="2xl" onKeyDown={(e) => e.key === 'Enter' && onSave()} />
                    <NumberInput.IncrementTrigger asChild>
                      <IconButton variant="outline" size="lg" aria-label="+1">
                        <LuPlus />
                      </IconButton>
                    </NumberInput.IncrementTrigger>
                  </NumberInput.Root>
                  <IconButton size="lg" aria-label={t('save')} onClick={onSave}>
                    <LuCheck />
                  </IconButton>
                </HStack>
              )}
            </Drawer.Body>
            <Drawer.Footer>
              <Button variant="outline" onClick={onClose}>
                {t('cancel')}
              </Button>
            </Drawer.Footer>
            <Drawer.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  )
}
