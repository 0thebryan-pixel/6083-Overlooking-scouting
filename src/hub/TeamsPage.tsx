// Front-end: hub "Teams" page. Sortable table of every team's stats (average, median or max),
// with last-4 and practice toggles, a print button, and the snapshot QR for teammate phones.
import { HubSkeleton } from '../shared/motion'
import { useMemo, useState } from 'react'
import { Box, Button, Dialog, HStack, Portal, SegmentGroup, Stack, Switch, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar, type DataColumn, type DataSort } from '@team6083/ui'
import { LuChartColumn, LuPrinter, LuQrCode } from 'react-icons/lu'
import { buildSnapshot, encodeSnapshot } from '../core/snapshot'
import { QrLoop } from '../scout/QrLoop'
import type { Season } from '../core/season'
import { statColumns, teamStats, type Summary3, type TeamStat } from '../core/stats'
import { useLang } from '../i18n/LangContext'
import { TeamLink } from './parts'
import { useHubData } from './useHubData'

type Measure = keyof Summary3

export function TeamsPage({ season, ourTeam }: { season: Season; ourTeam: number }) {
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
          <TeamLink team={s.team} />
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

  // Snapshot always uses full averages of real matches, whatever the table toggles show.
  const snapshotPayload = () =>
    encodeSnapshot(
      buildSnapshot({
        eventKey: event?.eventKey ?? '',
        createdAt: new Date().toISOString(),
        stats: teamStats(records ?? [], season),
        schedule: event?.schedule ?? [],
        season,
        ourTeam,
      }),
    )

  if (loading) return <HubSkeleton />
  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('teamsTitle')}
        after={<HStack>{event ? <Text color="fg.muted">{event.eventKey}</Text> : null}</HStack>}
        end={
          <>
            <Button size="sm" variant="outline" px={{ base: '0', sm: '3.5' }} aria-label={t('printPage')} className="no-print" onClick={() => window.print()}>
              <LuPrinter />
              <Box as="span" hideBelow="sm">
                {t('printPage')}
              </Box>
            </Button>
            <Dialog.Root size="md">
              <Dialog.Trigger asChild>
                <Button size="sm" px={{ base: '0', sm: '3.5' }} aria-label={t('showSnapshotQr')} className="no-print" disabled={stats.length === 0}>
                  <LuQrCode />
                  <Box as="span" hideBelow="sm">
                    {t('showSnapshotQr')}
                  </Box>
                </Button>
              </Dialog.Trigger>
              <Portal>
                <Dialog.Backdrop />
                <Dialog.Positioner>
                  <Dialog.Content>
                    <Dialog.Header>
                      <Dialog.Title>{t('showSnapshotQr')}</Dialog.Title>
                    </Dialog.Header>
                    <Dialog.Body>
                      <Stack gap="3" textAlign="center">
                        <Text color="fg.muted">{t('snapshotQrHint')}</Text>
                        <QrLoop payload={snapshotPayload()} />
                      </Stack>
                    </Dialog.Body>
                    <Dialog.Footer>
                      <Dialog.ActionTrigger asChild>
                        <Button variant="outline">{t('close')}</Button>
                      </Dialog.ActionTrigger>
                    </Dialog.Footer>
                  </Dialog.Content>
                </Dialog.Positioner>
              </Portal>
            </Dialog.Root>
          </>
        }
      />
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
