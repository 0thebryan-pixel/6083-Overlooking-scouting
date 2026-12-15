// Front-end: match-number box with a scroll wheel. Tap to type; hold the box to open a wheel of
// numbers (e.g. 11 12 13 14 15, top to bottom) that snaps to the middle and fades at the edges.
// Read-only mode just shows the number.
import { useEffect, useRef, useState } from 'react'
import { Box, Button, Input, Stack } from '@chakra-ui/react'
import { LuCheck } from 'react-icons/lu'

const ITEM_PX = 44
const VISIBLE = 5
const HOLD_MS = 400

interface Props {
  id?: string
  value: number
  onChange: (n: number) => void
  max?: number
  doneLabel: string
  /** Shows the number but can't be typed into or scrolled (e.g. set by an assignment QR). */
  readOnly?: boolean
}

export function NumberWheel({ id, value, onChange, max = 150, doneLabel, readOnly }: Props) {
  const [open, setOpen] = useState(false)
  // What the scout is typing; while not typing the box shows the value itself.
  const [typed, setTyped] = useState<string | null>(null)
  const text = typed ?? (value ? String(value) : '')
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wheel = useRef<HTMLDivElement>(null)
  const top = Math.max(max, value + 20)
  const numbers = Array.from({ length: top }, (_, i) => i + 1)

  // Open the wheel scrolled to the current value.
  useEffect(() => {
    if (open && wheel.current) wheel.current.scrollTop = (Math.max(1, value) - 1) * ITEM_PX
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = wheel.current
    if (!el) return
    const n = Math.min(top, Math.max(1, Math.round(el.scrollTop / ITEM_PX) + 1))
    if (n !== value) onChange(n)
  }

  return (
    <Stack gap="2">
      <Input
        id={id}
        inputMode="numeric"
        value={text}
        readOnly={readOnly}
        onChange={(e) => {
          if (readOnly) return
          const digits = e.target.value.replace(/\D/g, '')
          setTyped(digits)
          onChange(digits ? Number(digits) : 0)
        }}
        onBlur={() => setTyped(null)}
        onPointerDown={() => {
          if (readOnly) return
          hold.current = setTimeout(() => (setTyped(null), setOpen(true)), HOLD_MS)
        }}
        onPointerUp={() => clearTimeout(hold.current)}
        onPointerLeave={() => clearTimeout(hold.current)}
        onContextMenu={(e) => e.preventDefault()}
      />
      {open && (
        <Stack gap="2" align="center">
          <Box position="relative" w="40" h={`${ITEM_PX * VISIBLE}px`} borderWidth="1px" borderRadius="l3" bg="bg.subtle">
            {/* Band that marks the chosen number. */}
            <Box position="absolute" insetX="2" top={`${ITEM_PX * 2}px`} h={`${ITEM_PX}px`} borderRadius="l2" bg="colorPalette.subtle" colorPalette="brand" pointerEvents="none" />
            <Box
              ref={wheel}
              role="listbox"
              aria-label="wheel"
              h="full"
              overflowY="scroll"
              scrollSnapType="y mandatory"
              css={{
                scrollbarWidth: 'none',
                maskImage: 'linear-gradient(to bottom, transparent, black 35%, black 65%, transparent)',
              }}
              py={`${ITEM_PX * 2}px`}
              onScroll={onScroll}
            >
              {numbers.map((n) => (
                <Box
                  key={n}
                  role="option"
                  aria-selected={n === value}
                  h={`${ITEM_PX}px`}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  scrollSnapAlign="center"
                  fontSize={n === value ? '2xl' : 'xl'}
                  fontWeight={n === value ? 'bold' : 'normal'}
                  fontVariantNumeric="tabular-nums"
                  position="relative"
                  onClick={() => wheel.current?.scrollTo({ top: (n - 1) * ITEM_PX, behavior: 'smooth' })}
                >
                  {n}
                </Box>
              ))}
            </Box>
          </Box>
          <Button size="sm" onClick={() => setOpen(false)}>
            <LuCheck /> {doneLabel}
          </Button>
        </Stack>
      )}
    </Stack>
  )
}
