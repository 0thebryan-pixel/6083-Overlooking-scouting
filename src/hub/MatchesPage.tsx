// Front-end: hub "Matches" page. The schedule with predicted (and actual) scores; our matches
// highlighted; picking a match opens the 6-robot preview above the list.
import { useMemo, useState } from 'react'
import { Badge, HStack, Stack, Switch, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar, type DataColumn } from '@team6083/ui'
import { LuCalendarX } from 'react-icons/lu'
import { STATIONS } from '../core/match'
import { predictMatch } from '../core/predict'
import type { Season } from '../core/season'
import { teamStats } from '../core/stats'
import type { ScheduledMatch } from '../core/tba'
import { useLang } from '../i18n/LangContext'
import { MatchPreview } from './MatchPreview'
import { useHubData } from './useHubData'

export function MatchesPage({ season, ourTeam }: { season: Season; ourTeam: number }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [ours, setOurs] = useState(false)
  const [selected, setSelected] = useState<number>()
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

  const teamList = (m: ScheduledMatch, color: 'red' | 'blue') => (
    <HStack gap="1.5" fontVariantNumeric="tabular-nums" color={`${color}.fg`}>
      {STATIONS.filter((s) => s.startsWith(color)).map((s) =>
        m.teams[s] === ourTeam ? (
          <Badge key={s} colorPalette="brand">
            {m.teams[s]}
          </Badge>
        ) : (
          <Text key={s}>{m.teams[s]}</Text>
        ),
      )}
    </HStack>
  )

  const columns: DataColumn<ScheduledMatch>[] = [
    { key: 'match', header: '#', numeric: true, priority: 'primary', cell: (m) => m.matchNumber },
    { key: 'red', header: t('red'), cell: (m) => teamList(m, 'red') },
    { key: 'blue', header: t('blue'), cell: (m) => teamList(m, 'blue') },
    {
      key: 'predicted',
      header: t('predicted'),
      numeric: true,
      cell: (m) => {
        const p = predictMatch(m, stats)
        return `${p.red} – ${p.blue}`
      },
    },
    { key: 'actual', header: t('actual'), numeric: true, cell: (m) => (m.score ? `${m.score.red} – ${m.score.blue}` : null) },
  ]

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
      <DataTable
        aria-label={t('matchesTitle')}
        rows={rows}
        getRowId={(m) => String(m.matchNumber)}
        columns={columns}
        emptyCell="—"
        onRowClick={(m) => {
          setSelected(m.matchNumber)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    </Stack>
  )
}
