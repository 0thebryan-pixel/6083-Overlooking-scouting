// Front-end: scout "start" step, shown between setup and the match when the season config has a
// `start` block. A drawing of our end of the field with tappable start boxes (positions are in %
// of the drawing), and a side panel: Has preload toggle, team number in alliance colour, No show,
// Switch orientation (mirrors the drawing to match where the scout sits; remembered per phone)
// and Proceed, which starts the match timer.
import { useState } from 'react'
import { Box, Button, chakra, HStack, Stack, Text } from '@chakra-ui/react'
import { LuArrowLeftRight, LuChevronRight } from 'react-icons/lu'
import type { MatchHeader } from '../core/match'
import type { StartConfig } from '../core/season'
import { useLang } from '../i18n/LangContext'

const FLIP_KEY = 'scout.flip'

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
  const color = header.station.startsWith('red') ? 'red' : 'blue'
  const toggleFlip = () => {
    localStorage.setItem(FLIP_KEY, flip ? '0' : '1')
    setFlip(!flip)
  }

  return (
    <HStack align="stretch" gap="3" w="full">
      <Box
        role="radiogroup"
        aria-label={t('startPosition')}
        position="relative"
        flex="1"
        aspectRatio={3 / 4}
        maxH="70dvh"
        bg="gray.subtle"
        bgImage={config.image ? `url(${import.meta.env.BASE_URL}${config.image})` : undefined}
        bgSize="cover"
        transform={flip ? 'scaleX(-1)' : undefined}
        rounded="md"
        overflow="hidden"
        borderWidth="1px"
        opacity={noShow ? 0.4 : 1}
      >
        {/* Alliance wall: the drawer stations side of the field. */}
        <Box position="absolute" insetY="0" left="0" w="6%" bg={`${color}.solid`} />
        <Box position="absolute" insetY="0" left="50%" w="2px" bg="border.emphasized" />
        {config.positions.map((p) => {
          const on = start === p.id
          return (
            <chakra.button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${t('startPosition')} ${p.label}`}
              disabled={noShow}
              onClick={() => onChange(on ? undefined : p.id, preload)}
              position="absolute"
              left={`${p.x}%`}
              top={`${p.y}%`}
              w={`${p.w}%`}
              h={`${p.h}%`}
              borderWidth="3px"
              borderColor={on ? 'fg' : `${color}.solid`}
              bg={on ? `${color}.solid` : `${color}.subtle`}
              color={on ? `${color}.contrast` : `${color}.fg`}
              rounded="sm"
              fontWeight="bold"
              fontSize="xl"
              cursor="pointer"
            >
              <Box as="span" display="inline-block" transform={flip ? 'scaleX(-1)' : undefined}>
                {p.label}
              </Box>
            </chakra.button>
          )
        })}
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
        <Box flex="1" />
        <Button h="16" colorPalette="cyan" onClick={onProceed} fontSize="lg">
          {t('proceed')} <LuChevronRight />
        </Button>
      </Stack>
    </HStack>
  )
}
