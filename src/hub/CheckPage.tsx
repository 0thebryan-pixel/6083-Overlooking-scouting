// Front-end: hub "Check" page. Lists each match's scouted totals vs TBA's official breakdown,
// flags mismatches (with the scouts involved) and missing QR codes, and refreshes TBA data.
// The status badges double as toggles that show or hide those rows. A tolerance (default 10%)
// decides what counts as a mismatch; rows sort by the biggest % difference. A "Scouts" tab counts
// flagged alliances per scout (a refresher list). Scout "I made a mistake" notes show in orange.
// Above that, conflicts (two entries for one team in one match) can be edited or disabled.
// Each mismatched alliance has a "Fix counts" button to correct the scouts' counts by hand.
import { HubSkeleton } from '../shared/motion'
import { local } from '../shared/kv'
import { useMemo, useState } from 'react'
import { Badge, Box, chakra, Button, HStack, NumberInput, SegmentGroup, Stack, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar, toaster, type DataColumn } from '@team6083/ui'
import { LuCircleCheck, LuEye, LuEyeOff, LuRefreshCw } from 'react-icons/lu'
import type { Season } from '../core/season'
import { fetchEvent } from '../core/tba'
import { scoutErrorCounts, validateEvent, type AllianceValidation, type MatchValidation } from '../core/validation'
import type { MessageKey } from '../i18n/i18n'
import { useLang } from '../i18n/LangContext'
import type { MatchRecord } from '../core/match'
import { updateRecord } from '../core/records'
import { ConflictPanel } from './ConflictPanel'
import { MismatchFix } from './MismatchFix'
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
  const changeRecords = (changes: [MatchRecord, MatchRecord][]) => {
    if (!records || changes.length === 0) return
    const next = changes.reduce((list, [old, updated]) => updateRecord(list, old, updated), records)
    setEdited(next)
    void saveRecords(next)
    toaster.create({ title: t('countsFixed'), type: 'success' })
  }
  const [event, setEvent] = useState<StoredEvent | null>()
  type Status = MatchValidation['status']
  const [visible, setVisible] = useState<Set<Status>>(() => new Set<Status>(['mismatch', 'incomplete']))
  const toggle = (status: Status) =>
    setVisible((v) => {
      const next = new Set(v)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  const [busy, setBusy] = useState(false)
  const [tolerance, setTolerance] = useState(() => {
    const saved = Number(local.get('hub.tolerance') ?? 10)
    return Number.isFinite(saved) ? saved : 10
  })
  const changeTolerance = (n: number) => {
    const v = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0
    setTolerance(v)
    local.set('hub.tolerance', String(v))
  }
  const [tab, setTab] = useState<'matches' | 'scouts'>('matches')
  const current = event ?? loadedEvent

  const results = useMemo(
    () => (records && current ? validateEvent(records, current.schedule, season, tolerance) : []),
    [records, current, season, tolerance],
  )
  const shown = results.filter((r) => visible.has(r.status)).sort((a, b) => b.maxPct - a.maxPct || a.matchNumber - b.matchNumber)
  const scoutCounts = useMemo(() => scoutErrorCounts(results), [results])
  const counts = Object.fromEntries((Object.keys(STATUS) as MatchValidation['status'][]).map((s) => [s, results.filter((r) => r.status === s).length]))

  const matchOf = (n: number) => current?.schedule.find((m) => m.matchNumber === n)

  const refresh = async () => {
    const apiKey = local.get('hub.tbaKey')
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

  const allianceCell = (a: AllianceValidation, m: MatchValidation, color: 'red' | 'blue') => (
    <Stack gap="0.5">
      {a.missing.length > 0 && <Text color="orange.fg">{t('missing', { stations: a.missing.join(', ') })}</Text>}
      {a.checks
        .filter((c) => !c.ok)
        .map((c) => (
          <Text key={c.id} fontVariantNumeric="tabular-nums">
            {c.label}: {c.scouted} / {c.official} ({c.diff > 0 ? '+' : ''}
            {c.diff}, {c.pct}%)
          </Text>
        ))}
      {a.mistakes.map((n) => (
        <Badge key={`${n.scout}-${n.team}`} colorPalette="orange" whiteSpace="normal" alignSelf="start">
          {t('mistakeFrom', { scout: n.scout, team: n.team })}: {n.note}
        </Badge>
      ))}
      {a.reviews.length > 0 && (
        <Badge colorPalette="purple" alignSelf="start">
          {t('reviewTeams', { teams: a.reviews.join(', ') })}
        </Badge>
      )}
      {a.scouts.length > 0 && (
        <Text color="fg.muted" fontSize="xs">
          {a.scouts.join(', ')}
        </Text>
      )}
      {m.status === 'mismatch' && records && a.checks.some((c) => !c.ok) && matchOf(m.matchNumber) && (
        <MismatchFix
          season={season}
          match={matchOf(m.matchNumber)!}
          color={color}
          records={records}
          tolerance={tolerance}
          failing={a.checks.filter((c) => !c.ok).map((c) => c.id)}
          onSave={changeRecords}
        />
      )}
    </Stack>
  )

  const columns: DataColumn<MatchValidation>[] = [
    { key: 'match', header: '#', numeric: true, priority: 'primary', cell: (r) => r.matchNumber },
    {
      key: 'status',
      // Screen-reader-only header: an empty column header is announced as nothing.
      header: <chakra.span srOnly>{t('statusCol')}</chakra.span>,
      cell: (r) => <Badge colorPalette={STATUS[r.status].color}>{t(STATUS[r.status].key)}</Badge>,
    },
    { key: 'red', header: <Text color="red.fg">{t('red')}</Text>, label: t('red'), cell: (r) => (r.status === 'waiting' ? null : allianceCell(r.alliances.red, r, 'red')) },
    { key: 'blue', header: <Text color="blue.fg">{t('blue')}</Text>, label: t('blue'), cell: (r) => (r.status === 'waiting' ? null : allianceCell(r.alliances.blue, r, 'blue')) },
  ]

  if (loading) return <HubSkeleton />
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
      {records && <ConflictPanel season={season} records={records} schedule={current?.schedule} onChange={changeRecord} />}
      <HStack gap="4" wrap="wrap" justify="space-between">
        <SegmentGroup.Root value={tab} onValueChange={(e) => setTab(e.value as 'matches' | 'scouts')} size="sm">
          <SegmentGroup.Indicator />
          <SegmentGroup.Items items={[{ value: 'matches', label: t('matchesTab') }, { value: 'scouts', label: t('scoutsTab') }]} />
        </SegmentGroup.Root>
        <HStack gap="2">
          <Text fontSize="sm" id="tol-label">
            {t('tolerance')}
          </Text>
          <NumberInput.Root size="sm" w="20" min={0} max={100} value={String(tolerance)} onValueChange={(e) => changeTolerance(e.valueAsNumber)}>
            <NumberInput.Input aria-labelledby="tol-label" />
          </NumberInput.Root>
          <Text fontSize="sm">%</Text>
        </HStack>
      </HStack>
      {tab === 'scouts' ? (
        <DataTable
          aria-label={t('scoutsTab')}
          rows={scoutCounts}
          getRowId={(r) => r.scout}
          columns={[
            { key: 'scout', header: t('scout'), priority: 'primary', cell: (r) => r.scout },
            { key: 'flagged', header: t('flaggedCount'), numeric: true, cell: (r) => r.flagged },
            { key: 'matches', header: t('matchesTab'), cell: (r) => r.matches.join(', ') },
          ]}
          empty={<EmptyState icon={<LuCircleCheck />} title={t('allGood')} />}
        />
      ) : (
      <>
      <HStack gap="2" wrap="wrap">
        {(Object.keys(STATUS) as Status[]).map((s) => (
          <Button
            key={s}
            size="sm"
            colorPalette={STATUS[s].color}
            // Hidden statuses show as outline with a crossed-out eye. No fading: at 60% opacity the
            // text fell to 2.8:1 contrast, too faint to read.
            variant={visible.has(s) ? 'subtle' : 'outline'}
            aria-pressed={visible.has(s)}
            onClick={() => toggle(s)}
          >
            {visible.has(s) ? <LuEye /> : <LuEyeOff />}
            {t(STATUS[s].key)} {counts[s]}
          </Button>
        ))}
      </HStack>
      <DataTable
        aria-label={t('checkTitle')}
        rows={shown}
        getRowId={(r) => String(r.matchNumber)}
        columns={columns}
        empty={<EmptyState icon={<LuCircleCheck />} title={t('allGood')} description={t('allGoodHint')} />}
      />
      </>
      )}
    </Stack>
  )
}
