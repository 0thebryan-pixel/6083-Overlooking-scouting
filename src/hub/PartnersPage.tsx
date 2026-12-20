// Front-end: hub "Our matches" page (partner check), modelled on the whitepaper's SEALs screens.
// "Matches with": each of our upcoming matches with partner (green) and opponent (red) chips.
// "Team list": one expandable row per team in those matches with broken tags, no-shows, incap,
// endgame per match and green/red "Matches together" chips. Printable for pit visits.
import { deepSolid } from '../shared/contrast'
import { HubSkeleton } from '../shared/motion'
import { useMemo, useState } from 'react'
import { Box, Button, Heading, HStack, Stack, Text, Wrap } from '@chakra-ui/react'
import { EmptyState, TitleBar } from '@team6083/ui'
import { LuChevronDown, LuChevronRight, LuHandshake, LuPrinter } from 'react-icons/lu'
import { matchesTogether, ourMatches, reliability } from '../core/partners'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { TagChip, TeamLink } from './parts'
import { useHubData } from './useHubData'

export function PartnersPage({ season, ourTeam }: { season: Season; ourTeam: number }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [open, setOpen] = useState<number[]>([])
  const upcoming = useMemo(() => (event ? ourMatches(event.schedule, ourTeam) : []), [event, ourTeam])

  if (loading || !records) return <HubSkeleton />
  const names = new Map(event?.teams.map((tm) => [tm.number, tm.name]) ?? [])
  const teams = [...new Set(upcoming.flatMap((m) => [...m.partners, ...m.opponents]))].sort((a, b) => a - b)
  const allOpen = open.length === teams.length && teams.length > 0

  const section = (label: string, body: React.ReactNode) => (
    <HStack align="start" gap="3">
      <Text w="28" flexShrink="0" color="fg.muted" fontSize="sm">
        {label}
      </Text>
      <Box flex="1">{body}</Box>
    </HStack>
  )
  const none = (
    <Text color="fg.subtle" fontSize="sm">
      {t('nothingNoted')}
    </Text>
  )

  return (
    <Stack gap="5">
      <TitleBar
        level={1}
        title={t('partnersTitle')}
        end={
          <Button
            size="sm"
            variant="outline"
            px={{ base: '0', sm: '3.5' }}
            aria-label={t('printPage')}
            onClick={() => {
              setOpen(teams)
              setTimeout(() => window.print(), 100)
            }}
          >
            <LuPrinter />
            <Box as="span" hideBelow="sm">
              {t('printPage')}
            </Box>
          </Button>
        }
      />
      {upcoming.length === 0 ? (
        <EmptyState icon={<LuHandshake />} title={t('noOurMatches')} description={t('noOurMatchesHint')} />
      ) : (
        <>
          <HStack justify="space-between">
            <Heading size="lg">{t('matchesWith')}</Heading>
            <Button size="sm" {...deepSolid('green')} asChild>
              <a href="#team-list">{t('skipToTeams')}</a>
            </Button>
          </HStack>
          <Stack gap="2">
            {upcoming.map((m) => (
              <HStack key={m.match} gap="3" borderBottomWidth="1px" pb="2" wrap="wrap" aria-label={`match ${m.match}`}>
                <Text w="12" fontWeight="bold" fontSize="lg" fontVariantNumeric="tabular-nums">
                  M{m.match}
                </Text>
                <HStack gap="1.5">
                  {m.partners.map((tm) => (
                    <TagChip key={tm} palette="green">
                      <TeamLink team={tm} />
                    </TagChip>
                  ))}
                </HStack>
                <Text color="fg.muted" fontSize="sm">
                  vs
                </Text>
                <HStack gap="1.5">
                  {m.opponents.map((tm) => (
                    <TagChip key={tm} palette="red">
                      <TeamLink team={tm} />
                    </TagChip>
                  ))}
                </HStack>
              </HStack>
            ))}
          </Stack>

          <HStack justify="space-between" id="team-list" scrollMarginTop="24">
            <Heading size="lg">{t('teamList')}</Heading>
            <Button size="xs" variant="ghost" aria-label={allOpen ? t('collapseAll') : t('expandAll')} aria-expanded={allOpen} onClick={() => setOpen(allOpen ? [] : teams)}>
              {allOpen ? <LuChevronDown /> : <LuChevronRight />}
            </Button>
          </HStack>
          <Stack gap="0">
            {teams.map((team) => {
              const isOpen = open.includes(team)
              const rel = reliability(records, season, team)
              const together = matchesTogether(event?.schedule ?? [], ourTeam, team)
              const warn = rel.broken.length > 0 || rel.noShows.length > 0
              return (
                <Stack key={team} gap="3" borderBottomWidth="1px" py="3">
                  <HStack
                    as="button"
                    onClick={() => setOpen(isOpen ? open.filter((x) => x !== team) : [...open, team])}
                    aria-expanded={isOpen}
                    aria-label={`${team}`}
                    justify="space-between"
                    w="full"
                  >
                    {/* minW 0 lets a long team name shorten with "..." instead of widening the page. */}
                    <HStack gap="3" minW="0">
                      {isOpen ? <LuChevronDown /> : <LuChevronRight />}
                      <Text fontSize="xl" fontVariantNumeric="tabular-nums">
                        {team}
                      </Text>
                      <Text color="fg.muted" fontSize="sm" truncate>
                        {names.get(team)}
                      </Text>
                    </HStack>
                    {warn && <Box w="2.5" h="2.5" rounded="full" bg="orange.solid" />}
                  </HStack>
                  {isOpen && (
                    <Stack gap="2" ps="7">
                      {section(
                        t('broken'),
                        rel.broken.length ? (
                          <Wrap gap="1.5">
                            {rel.broken.map((b) => (
                              <TagChip key={b.tag} palette="orange">
                                {b.label}: {b.matches.map((n) => `M${n}`).join(', ')}
                              </TagChip>
                            ))}
                          </Wrap>
                        ) : (
                          none
                        ),
                      )}
                      {section(t('noShows'), rel.noShows.length ? <Text>{rel.noShows.map((n) => `M${n}`).join(', ')}</Text> : none)}
                      {section(
                        t('incapTime'),
                        rel.incap.length ? <Text>{rel.incap.map((i) => `M${i.match} ${i.sec}s`).join(', ')}</Text> : none,
                      )}
                      {section(
                        t('endgameResults'),
                        rel.endgame.length ? <Text>{rel.endgame.map((e) => `M${e.match} ${e.label}`).join(' · ')}</Text> : none,
                      )}
                      {section(
                        t('matchesTogether'),
                        <Wrap gap="1.5">
                          {together.map((x) => (
                            <TagChip key={x.match} palette={x.relation === 'partner' ? 'green' : 'red'} label={`M${x.match} ${t(x.relation)}`}>
                              M{x.match}
                            </TagChip>
                          ))}
                        </Wrap>,
                      )}
                    </Stack>
                  )}
                </Stack>
              )
            })}
          </Stack>
        </>
      )}
    </Stack>
  )
}
