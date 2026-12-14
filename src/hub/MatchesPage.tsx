// Front-end: hub "Matches" page, laid out like the whitepaper's schedule: match number with a
// check (played) or clock, red and blue alliance blocks (winner outlined, our team highlighted),
// actual or predicted scores with win %, and ranking-point icons (● win, ◆ bonus). Picking a
// match (or arriving with ?m=) opens the 6-robot preview above the list.
import { useMemo, useState } from 'react'
import { Badge, Box, Grid, HStack, Stack, Switch, Text } from '@chakra-ui/react'
import { EmptyState, TitleBar } from '@team6083/ui'
import { LuCalendarX, LuCheck, LuClock } from 'react-icons/lu'
import { STATIONS } from '../core/match'
import { predictMatch, predictRp } from '../core/predict'
import type { Season } from '../core/season'
import { teamStats } from '../core/stats'
import type { ScheduledMatch } from '../core/tba'
import { useLang } from '../i18n/LangContext'
import { MatchPreview } from './MatchPreview'
import { useHubData } from './useHubData'

export function MatchesPage({ season, ourTeam, initialMatch }: { season: Season; ourTeam: number; initialMatch?: number }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [ours, setOurs] = useState(false)
  const [selected, setSelected] = useState<number | undefined>(initialMatch)
  const stats = useMemo(() => (records ? teamStats(records, season) : []), [records, season])

  if (loading) return null
  if (!event || event.schedule.length === 0) {
    return (
      <Stack gap="6">
        <TitleBar level={1} title={t('matchesTitle')} />
        <EmptyState icon={<LuCalendarX />} title={t('noEventData')} description={t('needEventHint')} />
      </Stack>
    )
  }

  const isOurs = (m: ScheduledMatch) => Object.values(m.teams).includes(ourTeam)
  const rows = event.schedule.filter((m) => !ours || isOurs(m))
  // Default preview: our next unplayed match, else the next unplayed one.
  const upcoming = event.schedule.find((m) => !m.played && isOurs(m)) ?? event.schedule.find((m) => !m.played)
  const previewMatch = event.schedule.find((m) => m.matchNumber === (selected ?? upcoming?.matchNumber))

  const winRp = season.ranking?.win ?? 2
  const row = (m: ScheduledMatch) => {
    const p = predictMatch(m, stats)
    const rp = predictRp(m, stats, season)
    const winner = m.score ? (m.score.red > m.score.blue ? 'red' : m.score.blue > m.score.red ? 'blue' : undefined) : p.favourite === 'even' ? undefined : p.favourite
    const icons = (color: 'red' | 'blue') => {
      if (m.score) {
        const tbaRp = m.breakdown?.[color]?.rp
        const bonus = typeof tbaRp === 'number' ? Math.max(0, tbaRp - (winner === color ? winRp : 0)) : 0
        return `${winner === color ? '●' : ''}${'◆'.repeat(bonus)}`
      }
      return `${winner === color ? '●' : ''}${'◆'.repeat(rp[color].bonus.length)}`
    }
    const block = (color: 'red' | 'blue') => (
      <HStack
        bg={`${color}.solid`}
        color={`${color}.contrast`}
        justify="space-around"
        px="2"
        py="1.5"
        borderWidth="3px"
        borderColor={winner === color ? 'fg' : 'transparent'}
        fontWeight={winner === color ? 'bold' : 'normal'}
        fontSize={{ base: 'md', md: 'lg' }}
        fontVariantNumeric="tabular-nums"
      >
        {STATIONS.filter((s) => s.startsWith(color)).map((s) => (
          <Box key={s} px="1" bg={m.teams[s] === ourTeam ? 'yellow.solid' : undefined} color={m.teams[s] === ourTeam ? 'yellow.contrast' : undefined}>
            {m.teams[s]}
          </Box>
        ))}
      </HStack>
    )
    const score = (color: 'red' | 'blue') =>
      m.score ? (
        <Text fontWeight={winner === color ? 'bold' : 'normal'}>{m.score[color]}</Text>
      ) : (
        <Text fontStyle="italic" color="fg.muted">
          {p[color]}
        </Text>
      )
    const winPct = Math.round((p.redWin >= 0.5 ? p.redWin : 1 - p.redWin) * 100)
    return (
      <Grid
        key={m.matchNumber}
        as="button"
        aria-label={`match ${m.matchNumber}`}
        onClick={() => {
          setSelected(m.matchNumber)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        templateColumns="3rem 1fr 4rem 3rem"
        alignItems="center"
        gap="2"
        py="2"
        px="1"
        w="full"
        textAlign="start"
        borderBottomWidth="1px"
        bg={isOurs(m) ? 'green.subtle' : m.matchNumber === previewMatch?.matchNumber ? 'bg.muted' : undefined}
      >
        <Stack gap="0.5" align="center" fontSize="lg">
          <Text fontVariantNumeric="tabular-nums">{m.matchNumber}</Text>
          {m.played ? <LuCheck /> : <LuClock />}
        </Stack>
        <Stack gap="0">
          {block('red')}
          {block('blue')}
        </Stack>
        <Stack gap="1" align="end" fontVariantNumeric="tabular-nums">
          {score('red')}
          {score('blue')}
          {!m.score && winner && (
            <Text fontSize="2xs" color={`${winner}.fg`}>
              {t('winChance', { p: winPct })}
            </Text>
          )}
        </Stack>
        <Stack gap="1" borderStartWidth="1px" ps="2" fontSize="sm" opacity={m.score ? 1 : 0.6}>
          <Text minH="5">{icons('red')}</Text>
          <Text minH="5">{icons('blue')}</Text>
        </Stack>
      </Grid>
    )
  }

  return (
    <Stack gap="6">
      <TitleBar level={1} title={t('matchesTitle')} after={<Badge>{event.schedule.length}</Badge>} />
      {previewMatch && (
        <MatchPreview
          match={previewMatch}
          prediction={predictMatch(previewMatch, stats)}
          stats={stats}
          teams={event.teams}
          season={season}
          ourTeam={ourTeam}
        />
      )}
      <Switch.Root checked={ours} onCheckedChange={(e) => setOurs(e.checked)}>
        <Switch.HiddenInput />
        <Switch.Control />
        <Switch.Label>{t('ourMatches')}</Switch.Label>
      </Switch.Root>
      <Text color="fg.muted" fontSize="xs">
        {t('rpLegend')}
      </Text>
      <Stack gap="0" aria-label={t('matchesTitle')}>
        {rows.map(row)}
      </Stack>
    </Stack>
  )
}
