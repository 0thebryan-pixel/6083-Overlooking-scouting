// Front-end: "Snapshot" page for any teammate phone (drive coach, strategy). Scans the hub's
// snapshot QR and shows team averages and our upcoming matches with predicted scores, read-only.
import { local } from './shared/kv'
import { useRef, useState } from 'react'
import { Badge, Box, Button, Card, HStack, Stack, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar, type DataColumn, type DataSort } from '@team6083/ui'
import { LuScanLine, LuSmartphone } from 'react-icons/lu'
import { STATIONS } from './core/match'
import { FrameAssembler } from './core/qr'
import type { Season } from './core/season'
import { decodeSnapshot, type Snapshot } from './core/snapshot'
import { statColumns } from './core/stats'
import { useLang } from './i18n/LangContext'
import { CameraScanner } from './shared/CameraScanner'

const KEY = 'snapshot'

function loadSnapshot(): Snapshot | undefined {
  try {
    const raw = local.get(KEY)
    return raw ? (JSON.parse(raw) as Snapshot) : undefined
  } catch {
    return undefined
  }
}

export function SnapshotPage({ season, ourTeam }: { season: Season; ourTeam: number }) {
  const { t } = useLang()
  const [snap, setSnap] = useState<Snapshot | undefined>(loadSnapshot)
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState('')
  const assembler = useRef(new FrameAssembler())
  const [sort, setSort] = useState<DataSort['by']>({ key: 'points.total', direction: 'desc' })

  const onScan = (text: string) => {
    const frame = assembler.current.add(text)
    if (frame.status === 'error') return setProgress(frame.error)
    if (frame.status === 'partial') return setProgress(t('frameN', { i: frame.have, n: frame.total }))
    const decoded = decodeSnapshot(frame.payload)
    if (!decoded.ok) return setProgress(decoded.error)
    local.set(KEY, JSON.stringify(decoded.snapshot))
    setSnap(decoded.snapshot)
    setScanning(false)
    setProgress('')
  }

  const labels = new Map(statColumns(season).map((c) => [c.key, c.label]))
  const col = (key: string) => snap?.columns.indexOf(key) ?? -1
  const avgPoints = new Map(snap?.teams.map((tm) => [tm.team, tm.values[col('points.total')] ?? 0]) ?? [])

  const columns: DataColumn<Snapshot['teams'][number]>[] = snap
    ? [
        { key: 'team', header: t('team'), priority: 'primary', sortValue: (r) => r.team, cell: (r) => r.team },
        { key: 'm', header: t('matchesShort'), numeric: true, cell: (r) => r.matches },
        ...snap.columns.map(
          (key, i): DataColumn<Snapshot['teams'][number]> => ({
            key,
            header: labels.get(key) ?? key,
            label: labels.get(key) ?? key,
            numeric: true,
            priority: key === 'points.total' ? undefined : 'secondary',
            sortValue: (r) => r.values[i],
            cell: (r) => r.values[i],
          }),
        ),
      ]
    : []

  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('snapshotTitle')}
        description={snap ? t('snapshotFrom', { event: snap.eventKey, time: new Date(snap.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) }) : undefined}
        end={
          <Button size="sm" px={{ base: '0', sm: '3.5' }} aria-label={t('scanSnapshot')} onClick={() => setScanning(!scanning)}>
            <LuScanLine />
            <Box as="span" hideBelow="sm">
              {t('scanSnapshot')}
            </Box>
          </Button>
        }
      />
      {scanning && (
        <Stack gap="2">
          <CameraScanner onText={onScan} />
          {progress && <Text color="fg.muted">{progress}</Text>}
        </Stack>
      )}
      {!snap ? (
        <EmptyState icon={<LuSmartphone />} title={t('noSnapshot')} description={t('noSnapshotHint')} />
      ) : (
        <>
          {snap.ourMatches.length > 0 && (
            <Stack gap="3">
              <TitleBar title={t('ourUpcoming')} />
              {snap.ourMatches.map((m) => {
                const sum = (color: string) =>
                  Math.round(STATIONS.filter((s) => s.startsWith(color)).reduce((a, s) => a + (avgPoints.get(m.teams[s]) ?? 0), 0) * 10) / 10
                return (
                  <Card.Root key={m.matchNumber} size="sm">
                    <Card.Body>
                      <HStack justify="space-between" wrap="wrap" gap="2">
                        <Text fontWeight="medium">{t('matchN', { n: m.matchNumber })}</Text>
                        {(['red', 'blue'] as const).map((color) => (
                          <HStack key={color} gap="1.5" color={`${color}.fg`} fontVariantNumeric="tabular-nums">
                            {STATIONS.filter((s) => s.startsWith(color)).map((s) =>
                              m.teams[s] === ourTeam ? (
                                <Badge key={s} colorPalette="brand">
                                  {m.teams[s]}
                                </Badge>
                              ) : (
                                <Text key={s}>{m.teams[s]}</Text>
                              ),
                            )}
                            <Text fontWeight="bold">{sum(color)}</Text>
                          </HStack>
                        ))}
                      </HStack>
                    </Card.Body>
                  </Card.Root>
                )
              })}
            </Stack>
          )}
          <DataTable aria-label={t('snapshotTitle')} rows={snap.teams} getRowId={(r) => String(r.team)} columns={columns} sort={{ by: sort, onChange: setSort }} />
        </>
      )}
    </Stack>
  )
}
