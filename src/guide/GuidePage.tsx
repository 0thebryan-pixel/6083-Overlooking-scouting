// Guide: the Guide page. Lists every page of the app in three groups (scout phone, hub at the
// event, strategy) with a short summary, its chapters, and buttons to watch the demo or open the
// page. "#/guide?demo=scout&ch=2" opens a demo straight away (used by each page's "?" button).
import { useState } from 'react'
import { Badge, Box, Button, Card, HStack, Link, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { PageColumn, TitleBar } from '@team6083/ui'
import { LuExternalLink, LuPlay } from 'react-icons/lu'
import { useLang } from '../i18n/LangContext'
import { DemoPlayer } from './DemoPlayer'
import { DEMOS, GROUPS } from './demos'
import type { Demo } from './types'

function fromHash(): { demo: Demo; chapter: number } | undefined {
  const query = window.location.hash.split('?')[1] ?? ''
  const params = new URLSearchParams(query)
  const demo = DEMOS.find((d) => d.id === params.get('demo'))
  if (!demo) return undefined
  const chapter = Math.max(0, demo.chapters.findIndex((c) => c.id === params.get('ch')))
  return { demo, chapter }
}

export function GuidePage() {
  const { t, lang } = useLang()
  const [playing, setPlaying] = useState(fromHash)

  const close = () => {
    setPlaying(undefined)
    // Drop "?demo=..." without a page change.
    if (window.location.hash.startsWith('#/guide?')) history.replaceState(null, '', '#/guide')
  }

  return (
    <PageColumn>
      <Stack gap="8">
        <TitleBar level={1} title={t('guideTitle')} description={t('guideIntro')} />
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
      {playing && <DemoPlayer key={`${playing.demo.id}-${playing.chapter}`} demo={playing.demo} startChapter={playing.chapter} onClose={close} />}
    </PageColumn>
  )
}
