// Front-end: scout "start" step, shown between setup and the match when the season config has a
// `start` block. A drawing of the field with both alliance walls and tappable start boxes on our
// alliance's half (positions are in % of the drawing, written as if our wall were on the left).
// Side panel: Has preload, team number in alliance colour, No show, Switch orientation (puts the
// other alliance's wall on the left to match where the scout sits; remembered per phone), Drag
// (turns the robot into a box the scout can drag, or nudge with arrow keys, to any spot) and
// Proceed, which starts the match timer. The dragged robot can't cross into the other alliance's half. A dragged spot is saved as "@x,y" (same % coordinates).
import { useRef, useState } from 'react'
import { Box, Button, chakra, HStack, Stack, Text } from '@chakra-ui/react'
import { LuArrowLeftRight, LuChevronRight, LuMove } from 'react-icons/lu'
import type { MatchHeader } from '../core/match'
import type { StartConfig } from '../core/season'
import { useLang } from '../i18n/LangContext'

const FLIP_KEY = 'scout.flip'
/** Size of the draggable robot box, in % of the drawing. */
const ROBOT = { w: 14, h: 11 }
/** Width of each alliance wall band, in % of the drawing. */
const WALL = 6

/** Reads a dragged spot ("@x,y") back into numbers; undefined for a preset box id. */
export function parseCustomStart(start: string | undefined): { x: number; y: number } | undefined {
  const m = start?.match(/^@(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/)
  return m ? { x: Number(m[1]), y: Number(m[2]) } : undefined
}

interface Props {
  config: StartConfig
  header: MatchHeader
  start?: string
  preload?: boolean
  noShow: boolean
  onChange: (start: string | undefined, preload: boolean | undefined) => void
  onNoShow: (noShow: boolean) => void
  onProceed: () => void
}

export function StartStep({ config, header, start, preload, noShow, onChange, onNoShow, onProceed }: Props) {
  const { t } = useLang()
  const [flip, setFlip] = useState(() => localStorage.getItem(FLIP_KEY) === '1')
  const custom = parseCustomStart(start)
  const [drag, setDrag] = useState(custom !== undefined)
  const field = useRef<HTMLDivElement>(null)
  const color = header.station.startsWith('red') ? 'red' : 'blue'
  const other = color === 'red' ? 'blue' : 'red'
  // Our wall is on the left unless the scout switched orientation.
  const ourLeft = !flip
  const toScreenX = (x: number, w: number) => (ourLeft ? x : 100 - x - w)
  const fromScreenX = (x: number, w: number) => (ourLeft ? x : 100 - x - w)
  const toggleFlip = () => {
    localStorage.setItem(FLIP_KEY, flip ? '0' : '1')
    setFlip(!flip)
  }

  const clamp = (n: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, n)))
  // The robot stays on our alliance's half: between our wall and the centre line.
  const setCustom = (x: number, y: number) => onChange(`@${clamp(x, WALL, 50 - ROBOT.w)},${clamp(y, 0, 100 - ROBOT.h)}`, preload)
  /** Robot spot in our-wall-left coordinates: the dragged spot, else the chosen box, else centre of our half. */
  const robotSpot = () => {
    if (custom) return custom
    const box = config.positions.find((p) => p.id === start)
    if (box) return { x: box.x + (box.w - ROBOT.w) / 2, y: box.y + (box.h - ROBOT.h) / 2 }
    return { x: 25 - ROBOT.w / 2, y: 50 - ROBOT.h / 2 }
  }
  const toggleDrag = () => {
    if (drag) {
      if (custom) onChange(undefined, preload)
      setDrag(false)
    } else {
      const s = robotSpot()
      setCustom(s.x, s.y)
      setDrag(true)
    }
  }
  const moveTo = (clientX: number, clientY: number) => {
    const rect = field.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const sx = ((clientX - rect.left) / rect.width) * 100 - ROBOT.w / 2
    const sy = ((clientY - rect.top) / rect.height) * 100 - ROBOT.h / 2
    setCustom(fromScreenX(sx, ROBOT.w), sy)
  }
  const nudge = (e: React.KeyboardEvent) => {
    const s = robotSpot()
    const step = e.shiftKey ? 5 : 1
    const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
    const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0
    if (!dx && !dy) return
    e.preventDefault()
    setCustom(s.x + (ourLeft ? dx : -dx), s.y + dy)
  }
  const spot = robotSpot()

  return (
    <HStack align="stretch" gap="3" w="full">
      <Box
        ref={field}
        role={drag ? undefined : 'radiogroup'}
        aria-label={t('startPosition')}
        position="relative"
        flex="1"
        aspectRatio={3 / 4}
        maxH="70dvh"
        bg="gray.subtle"
        bgImage={config.image ? `url(${import.meta.env.BASE_URL}${config.image})` : undefined}
        bgSize="cover"
        transform={config.image && !ourLeft ? 'scaleX(-1)' : undefined}
        rounded="md"
        overflow="hidden"
        borderWidth="1px"
        opacity={noShow ? 0.4 : 1}
        touchAction={drag ? 'none' : undefined}
        onPointerDown={drag && !noShow ? (e) => (e.currentTarget.setPointerCapture?.(e.pointerId), moveTo(e.clientX, e.clientY)) : undefined}
        onPointerMove={drag && !noShow ? (e) => e.buttons > 0 && moveTo(e.clientX, e.clientY) : undefined}
      >
        {/* Each half tinted, and each alliance wall, in that alliance's colour. */}
        <Box data-testid="left-wall" data-color={ourLeft ? color : other} position="absolute" insetY="0" left="0" w="50%" bg={`${ourLeft ? color : other}.subtle`} opacity={0.5} />
        <Box position="absolute" insetY="0" right="0" w="50%" bg={`${ourLeft ? other : color}.subtle`} opacity={0.5} />
        <Box position="absolute" insetY="0" left="0" w="6%" bg={`${ourLeft ? color : other}.solid`} />
        <Box position="absolute" insetY="0" right="0" w="6%" bg={`${ourLeft ? other : color}.solid`} />
        <Box position="absolute" insetY="0" left="50%" w="2px" bg="border.emphasized" />
        {config.positions.map((p) => {
          const on = !drag && start === p.id
          return (
            <chakra.button
              key={p.id}
              type="button"
              role={drag ? undefined : 'radio'}
              aria-checked={drag ? undefined : on}
              aria-label={`${t('startPosition')} ${p.label}`}
              disabled={noShow || drag}
              onClick={() => onChange(on ? undefined : p.id, preload)}
              position="absolute"
              left={`${toScreenX(p.x, p.w)}%`}
              top={`${p.y}%`}
              w={`${p.w}%`}
              h={`${p.h}%`}
              borderWidth="3px"
              borderStyle={drag ? 'dashed' : 'solid'}
              borderColor={on ? 'fg' : `${color}.solid`}
              bg={on ? `${color}.solid` : drag ? 'transparent' : `${color}.subtle`}
              color={on ? `${color}.contrast` : `${color}.fg`}
              opacity={drag ? 0.5 : 1}
              rounded="sm"
              fontWeight="bold"
              fontSize="xl"
              cursor={drag ? 'default' : 'pointer'}
            >
              {p.label}
            </chakra.button>
          )
        })}
        {drag && (
          <Box
            role="slider"
            tabIndex={0}
            aria-label={t('robotSpot')}
            aria-valuetext={`${Math.round(spot.x)}, ${Math.round(spot.y)}`}
            onKeyDown={nudge}
            position="absolute"
            left={`${toScreenX(spot.x, ROBOT.w)}%`}
            top={`${spot.y}%`}
            w={`${ROBOT.w}%`}
            h={`${ROBOT.h}%`}
            bg={`${color}.solid`}
            color={`${color}.contrast`}
            borderWidth="3px"
            borderColor="fg"
            rounded="md"
            shadow="lg"
            display="flex"
            alignItems="center"
            justifyContent="center"
            fontWeight="bold"
            fontSize="sm"
            cursor="grab"
            pointerEvents="none"
          >
            {header.teamNumber || <LuMove />}
          </Box>
        )}
      </Box>
      <Stack gap="2" w={{ base: '36', sm: '44' }} flexShrink="0">
        {config.preload && (
          <Button
            h="16"
            aria-pressed={!!preload}
            disabled={noShow}
            colorPalette="orange"
            variant={preload ? 'solid' : 'outline'}
            onClick={() => onChange(start, !preload)}
            whiteSpace="normal"
          >
            {t('hasPreload')}
          </Button>
        )}
        <Text textAlign="center" fontSize="3xl" fontWeight="bold" color={`${color}.fg`} fontVariantNumeric="tabular-nums">
          {header.teamNumber}
        </Text>
        <Button h="12" aria-pressed={noShow} variant={noShow ? 'solid' : 'outline'} colorPalette="gray" onClick={() => onNoShow(!noShow)}>
          {t('noShow')}
        </Button>
        <Button h="12" variant="outline" onClick={toggleFlip} whiteSpace="normal">
          <LuArrowLeftRight /> {t('switchOrientation')}
        </Button>
        <Button h="12" aria-pressed={drag} disabled={noShow} variant={drag ? 'solid' : 'outline'} onClick={toggleDrag} whiteSpace="normal">
          <LuMove /> {t('dragRobot')}
        </Button>
        <Box flex="1" />
        <Button h="16" colorPalette="cyan" onClick={onProceed} fontSize="lg">
          {t('proceed')} <LuChevronRight />
        </Button>
      </Stack>
    </HStack>
  )
}
