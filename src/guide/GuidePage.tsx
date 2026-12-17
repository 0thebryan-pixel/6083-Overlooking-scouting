// Guide: the Guide page. Lists every page of the app in three groups (scout phone, hub at the
// event, strategy) with a short summary, its chapters, and buttons to watch the demo or open the
// page. "#/guide?demo=scout&ch=2" opens a demo straight away (used by each page's "?" button).
// Phones get the phone version of each demo by themselves. On a laptop, the Laptop / Phone switch
// plays the phone version inside a phone-size frame (the app itself in an <iframe>, so the page
// lays out exactly as on a phone); "&embed=1" is that framed copy, which only shows the player.
import { useEffect } from 'react'
import { useState } from 'react'
import { Badge, Box, Button, Card, HStack, IconButton, Link, SegmentGroup, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { PageColumn, TitleBar } from '@team6083/ui'
import { LuExternalLink, LuPlay, LuX } from 'react-icons/lu'
import { useLang } from '../i18n/LangContext'
import { DemoPlayer, PHONE_MAX_W } from './DemoPlayer'
import { DEMOS, GROUPS } from './demos'
import type { Demo } from './types'

const hashParams = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '')
const PHONE_W = 390
const PHONE_H = 844

function fromHash(): { demo: Demo; chapter: number } | undefined {
  const params = hashParams()
  const demo = DEMOS.find((d) => d.id === params.get('demo'))
  if (!demo) return undefined
  const chapter = Math.max(0, demo.chapters.findIndex((c) => c.id === params.get('ch')))
  return { demo, chapter }
}

export function GuidePage() {
  const { t, lang } = useLang()
  const [playing, setPlaying] = useState(fromHash)
  const [embed] = useState(() => hashParams().get('embed') === '1')
  const [bigScreen] = useState(() => window.innerWidth >= PHONE_MAX_W)
  const [device, setDevice] = useState<'laptop' | 'phone'>('laptop')

  const close = () => {
    setPlaying(undefined)
    // Drop "?demo=..." without a page change.
    if (window.location.hash.startsWith('#/guide?')) history.replaceState(null, '', '#/guide')
  }

  // The framed phone copy tells this page when its Close button was pressed.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'guide-close') close()
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])

  if (embed) {
    if (!playing) return null
    return <DemoPlayer demo={playing.demo} startChapter={playing.chapter} onClose={() => window.parent.postMessage({ type: 'guide-close' }, window.location.origin)} />
  }

  return (
    <PageColumn>
      <Stack gap="8">
        <TitleBar level={1} title={t('guideTitle')} description={t('guideIntro')} />
        {bigScreen && (
          <HStack gap="3">
            <Text fontSize="sm" color="fg.muted">
              {t('demoDevice')}
            </Text>
            <SegmentGroup.Root size="sm" value={device} onValueChange={(e) => setDevice(e.value as 'laptop' | 'phone')}>
              <SegmentGroup.Indicator />
              <SegmentGroup.Items items={[{ value: 'laptop', label: t('deviceLaptop') }, { value: 'phone', label: t('devicePhone') }]} />
            </SegmentGroup.Root>
          </HStack>
        )}
        {GROUPS.map((g) => {
          const demos = DEMOS.filter((d) => d.group === g.id)
          if (!demos.length) return null
          return (
            <Stack key={g.id} gap="3">
              <TitleBar level={2} title={t(g.label)} />
              <SimpleGrid columns={{ base: 1, lg: 2 }} gap="4">
                {demos.map((d) => (
                  <Card.Root key={d.id} size="sm" data-testid={`guide-${d.id}`}>
                    <Card.Header>
                      <HStack justify="space-between" align="start" gap="3">
                        <Stack gap="1">
                          <Text fontWeight="semibold" fontSize="lg">
                            {d.title[lang]}
                          </Text>
                          <Text color="fg.muted" fontSize="sm">
                            {d.summary[lang]}
                          </Text>
                        </Stack>
                      </HStack>
                    </Card.Header>
                    <Card.Body>
                      <Stack gap="2">
                        {d.chapters.map((c, i) => (
                          <HStack key={c.id} gap="3" align="start">
                            <Badge variant="subtle" flexShrink={0} mt="0.5">
                              {i + 1}
                            </Badge>
                            <Box flex="1" minW="0">
                              <Text fontSize="sm" fontWeight="medium">
                                {c.title[lang]}
                              </Text>
                              <Text fontSize="xs" color="fg.muted">
                                {c.summary[lang]}
                              </Text>
                            </Box>
                            <Button size="xs" variant="ghost" onClick={() => setPlaying({ demo: d, chapter: i })} aria-label={`${t('watchChapter')}: ${c.title[lang]}`}>
                              <LuPlay /> {t('watchChapter')}
                            </Button>
                          </HStack>
                        ))}
                      </Stack>
                    </Card.Body>
                    <Card.Footer>
                      <HStack gap="2">
                        <Button size="sm" onClick={() => setPlaying({ demo: d, chapter: 0 })}>
                          <LuPlay /> {t('watchDemo')}
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`#${d.routes[0]}`}>
                            <LuExternalLink /> {t('openPage')}
                          </Link>
                        </Button>
                      </HStack>
                    </Card.Footer>
                  </Card.Root>
                ))}
              </SimpleGrid>
            </Stack>
          )
        })}
      </Stack>
      {playing &&
        (bigScreen && device === 'phone' ? (
          <PhoneFrame key={`${playing.demo.id}-${playing.chapter}`} demo={playing.demo} chapter={playing.chapter} onClose={close} label={t('demoClose')} />
        ) : (
          <DemoPlayer key={`${playing.demo.id}-${playing.chapter}`} demo={playing.demo} startChapter={playing.chapter} onClose={close} />
        ))}
    </PageColumn>
  )
}

/** Laptop showing the phone version: the app in a phone-size frame, scaled to fit the screen. */
function PhoneFrame({ demo, chapter, onClose, label }: { demo: Demo; chapter: number; onClose: () => void; label: string }) {
  const scale = Math.min(1, (window.innerHeight - 48) / (PHONE_H + 24))
  const src = `${window.location.pathname}#/guide?demo=${demo.id}&ch=${demo.chapters[chapter].id}&embed=1`
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <Box position="fixed" inset="0" zIndex="overlay" bg="blackAlpha.700" display="flex" alignItems="center" justifyContent="center" data-testid="phone-frame">
      <Box
        style={{ transform: `scale(${scale})` }}
        bg="gray.900"
        p="3"
        rounded="3xl"
        shadow="2xl"
        flexShrink={0}
      >
        <iframe title={demo.id} src={src} width={PHONE_W} height={PHONE_H} style={{ border: 0, borderRadius: 24, display: 'block', background: 'white' }} />
      </Box>
      <IconButton position="absolute" top="4" right="4" aria-label={label} onClick={onClose} rounded="full" variant="solid">
        <LuX />
      </IconButton>
    </Box>
  )
}
