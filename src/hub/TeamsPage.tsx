// Front-end: hub "Teams" page. Sortable table of every team's stats (average, median or max),
// with a last-4-matches toggle and a toggle to include practice records.
import { useMemo, useState } from 'react'
import { HStack, SegmentGroup, Stack, Switch, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar, type DataColumn, type DataSort } from '@team6083/ui'
import { LuChartColumn } from 'react-icons/lu'
import type { Season } from '../core/season'
import { statColumns, teamStats, type Summary3, type TeamStat } from '../core/stats'
import { useLang } from '../i18n/LangContext'
import { useHubData } from './useHubData'

type Measure = keyof Summary3

export function TeamsPage({ season }: { season: Season }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [measure, setMeasure] = useState<Measure>('avg')
  const [last4, setLast4] = useState(false)
  const [practice, setPractice] = useState(false)
  const [sort, setSort] = useState<DataSort['by']>({ key: 'points.total', direction: 'desc' })

  const stats = useMemo(
    () => (records ? teamStats(records, season, { lastN: last4 ? 4 : undefined, includePractice: practice }) : []),
    [records, season, last4, practice],
  )
  const names = new Map(event?.teams.map((tm) => [tm.number, tm.name]) ?? [])

  const columns: DataColumn<TeamStat>[] = [
    {
      key: 'team',
      header: t('team'),
      priority: 'primary',
      sortValue: (s) => s.team,
      cell: (s) => (
        <Stack gap="0">
          <Text fontWeight="medium" fontVariantNumeric="tabular-nums">
            {s.team}
          </Text>
          {names.get(s.team) ? (
            <Text color="fg.muted" fontSize="xs" truncate maxW="40">
              {names.get(s.team)}
            </Text>
          ) : null}
        </Stack>
      ),
    },
    { key: 'matches', header: t('matchesShort'), numeric: true, sortValue: (s) => s.matches, cell: (s) => s.matches },
    ...statColumns(season).map(
      (c): DataColumn<TeamStat> => ({
        key: c.key,
        header: c.label,
        label: c.label,
        numeric: true,
        priority: c.key === 'points.total' ? undefined : 'secondary',
        sortValue: (s) => s.metrics[c.key][measure],
        cell: (s) => `${s.metrics[c.key][measure]}${c.unit === 'sec' ? 's' : ''}`,
      }),
    ),
  ]

  if (loading) return null
  return (
    <Stack gap="6">
      <TitleBar level={1} title={t('teamsTitle')} after={<HStack>{event ? <Text color="fg.muted">{event.eventKey}</Text> : null}</HStack>} />
      <HStack gap="6" wrap="wrap">
        <SegmentGroup.Root size="sm" value={measure} onValueChange={(e) => e.value && setMeasure(e.value as Measure)}>
          <SegmentGroup.Indicator />
          <SegmentGroup.Items
            items={[
              { value: 'avg', label: t('avg') },
              { value: 'median', label: t('median') },
              { value: 'max', label: t('max') },
            ]}
          />
        </SegmentGroup.Root>
        <Switch.Root checked={last4} onCheckedChange={(e) => setLast4(e.checked)}>
          <Switch.HiddenInput />
          <Switch.Control />
          <Switch.Label>{t('last4')}</Switch.Label>
        </Switch.Root>
        <Switch.Root checked={practice} onCheckedChange={(e) => setPractice(e.checked)}>
          <Switch.HiddenInput />
          <Switch.Control />
          <Switch.Label>{t('includePractice')}</Switch.Label>
        </Switch.Root>
      </HStack>
      <DataTable
        aria-label={t('teamsTitle')}
        rows={stats}
        getRowId={(s) => String(s.team)}
        columns={columns}
        sort={{ by: sort, onChange: setSort }}
        empty={<EmptyState icon={<LuChartColumn />} title={t('noData')} description={t('noDataHint')} />}
      />
    </Stack>
  )
}
