// Front-end: hub "Check" page. Lists each match's scouted totals vs TBA's official breakdown,
// flags mismatches (with the scouts involved) and missing QR codes, and refreshes TBA data.
// Above that, conflicts (two entries for one team in one match) can be edited or disabled.
import { useMemo, useState } from 'react'
import { Badge, Box, Button, HStack, SegmentGroup, Stack, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar, toaster, type DataColumn } from '@team6083/ui'
import { LuCircleCheck, LuRefreshCw } from 'react-icons/lu'
import type { Season } from '../core/season'
import { fetchEvent } from '../core/tba'
import { validateEvent, type AllianceValidation, type MatchValidation } from '../core/validation'
import type { MessageKey } from '../i18n/i18n'
import { useLang } from '../i18n/LangContext'
import type { MatchRecord } from '../core/match'
import { updateRecord } from '../core/records'
import { ConflictPanel } from './ConflictPanel'
import { saveEvent, saveRecords, type StoredEvent } from './storage'
import { useHubData } from './useHubData'

const STATUS: Record<MatchValidation['status'], { color: string; key: MessageKey }> = {
  ok: { color: 'green', key: 'statusOk' },
  mismatch: { color: 'red', key: 'statusMismatch' },
  incomplete: { color: 'orange', key: 'statusIncomplete' },
  waiting: { color: 'gray', key: 'statusWaiting' },
}

export function CheckPage({ season }: { season: Season }) {
  const { t } = useLang()
  const { records: loadedRecords, event: loadedEvent, loading } = useHubData()
  const [edited, setEdited] = useState<MatchRecord[]>()
  const records = edited ?? loadedRecords
  const changeRecord = (old: MatchRecord, updated: MatchRecord) => {
    if (!records) return
    const next = updateRecord(records, old, updated)
    setEdited(next)
    void saveRecords(next)
  }
  const [event, setEvent] = useState<StoredEvent | null>()
  const [filter, setFilter] = useState<'problems' | 'all'>('problems')
  const [busy, setBusy] = useState(false)
  const current = event ?? loadedEvent

  const results = useMemo(
    () => (records && current ? validateEvent(records, current.schedule, season) : []),
    [records, current, season],
  )
  const shown = filter === 'all' ? results : results.filter((r) => r.status === 'mismatch' || r.status === 'incomplete')
  const counts = Object.fromEntries((Object.keys(STATUS) as MatchValidation['status'][]).map((s) => [s, results.filter((r) => r.status === s).length]))

  const refresh = async () => {
    const apiKey = localStorage.getItem('hub.tbaKey')
    if (!apiKey || !current) return toaster.create({ title: t('needKey'), type: 'error' })
    setBusy(true)
    try {
      const { schedule, teams } = await fetchEvent(current.eventKey, apiKey)
      const next: StoredEvent = { ...current, schedule, teams, source: 'tba', updatedAt: new Date().toISOString() }
      await saveEvent(next)
      setEvent(next)
      toaster.create({ title: t('refreshed'), type: 'success' })
    } catch (err) {
      toaster.create({ title: (err as Error).message, type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const allianceCell = (a: AllianceValidation) => (
    <Stack gap="0.5">
      {a.missing.length > 0 && <Text color="orange.fg">{t('missing', { stations: a.missing.join(', ') })}</Text>}
      {a.checks
        .filter((c) => !c.ok)
        .map((c) => (
          <Text key={c.id} fontVariantNumeric="tabular-nums">
            {c.label}: {c.scouted} / {c.official} ({c.diff > 0 ? '+' : ''}
            {c.diff})
          </Text>
        ))}
      {a.scouts.length > 0 && (
        <Text color="fg.muted" fontSize="xs">
          {a.scouts.join(', ')}
        </Text>
      )}
    </Stack>
  )

  const columns: DataColumn<MatchValidation>[] = [
    { key: 'match', header: '#', numeric: true, priority: 'primary', cell: (r) => r.matchNumber },
    {
      key: 'status',
      header: '',
      cell: (r) => <Badge colorPalette={STATUS[r.status].color}>{t(STATUS[r.status].key)}</Badge>,
    },
    { key: 'red', header: <Text color="red.fg">{t('red')}</Text>, label: t('red'), cell: (r) => (r.status === 'waiting' ? null : allianceCell(r.alliances.red)) },
    { key: 'blue', header: <Text color="blue.fg">{t('blue')}</Text>, label: t('blue'), cell: (r) => (r.status === 'waiting' ? null : allianceCell(r.alliances.blue)) },
  ]

  if (loading) return null
  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('checkTitle')}
        end={
          <Button size="sm" variant="outline" px={{ base: '0', sm: '3.5' }} aria-label={t('refreshTba')} loading={busy} onClick={() => void refresh()}>
            <LuRefreshCw />
            <Box as="span" hideBelow="sm">
              {t('refreshTba')}
            </Box>
          </Button>
        }
      />
      {records && <ConflictPanel season={season} records={records} onChange={changeRecord} />}
      <HStack gap="2" wrap="wrap">
        {(Object.keys(STATUS) as MatchValidation['status'][]).map((s) => (
          <Badge key={s} colorPalette={STATUS[s].color} size="lg">
            {t(STATUS[s].key)} {counts[s]}
          </Badge>
        ))}
      </HStack>
      <SegmentGroup.Root size="sm" value={filter} onValueChange={(e) => e.value && setFilter(e.value as 'problems' | 'all')}>
        <SegmentGroup.Indicator />
        <SegmentGroup.Items
          items={[
            { value: 'problems', label: t('problemsOnly') },
            { value: 'all', label: t('all') },
          ]}
        />
      </SegmentGroup.Root>
      <DataTable
        aria-label={t('checkTitle')}
        rows={shown}
        getRowId={(r) => String(r.matchNumber)}
        columns={columns}
        empty={<EmptyState icon={<LuCircleCheck />} title={t('allGood')} description={t('allGoodHint')} />}
      />
    </Stack>
  )
}
