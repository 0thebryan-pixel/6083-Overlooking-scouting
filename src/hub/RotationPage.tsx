// Front-end: hub "Rotation" page. Builds the scout rotation from the saved schedule and the
// roster, shows it per shift (printable), and shows each scout's assignment QR to scan once.
import { useEffect, useMemo, useState } from 'react'
import { Badge, Box, Button, Card, Field, NativeSelect, Stack, Text } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar } from '@team6083/ui'
import { LuCalendarX, LuPrinter } from 'react-icons/lu'
import { encodeAssignments } from '../core/assignments'
import { STATIONS } from '../core/match'
import { buildRotation, type Assignment } from '../core/rotation'
import { useLang } from '../i18n/LangContext'
import { QrLoop } from '../scout/QrLoop'
import { loadEvent, type StoredEvent } from './storage'

interface Row {
  matchNumber: number
  shift: number
  cells: Record<string, Assignment>
}

export function RotationPage({ roster, shiftLength }: { roster: string[]; shiftLength: number }) {
  const { t } = useLang()
  const [event, setEvent] = useState<StoredEvent | null>()
  const [picked, setScout] = useState(roster[0] ?? '')
  // If the roster was edited in Settings, a picked name that is gone falls back to the first scout.
  const scout = roster.includes(picked) ? picked : (roster[0] ?? '')

  useEffect(() => {
    void loadEvent().then((e) => setEvent(e ?? null))
  }, [])

  const rotation = useMemo(
    () => (event ? buildRotation(event.schedule, roster, { shiftLength }) : undefined),
    [event, roster, shiftLength],
  )

  if (event === undefined) return null
  if (!event || event.schedule.length === 0) {
    return (
      <Stack gap="6">
        <TitleBar level={1} title={t('rotationTitle')} />
        <EmptyState icon={<LuCalendarX />} title={t('needEvent')} description={t('needEventHint')} />
      </Stack>
    )
  }
  if (!rotation?.ok) return <Text color="fg.error">{rotation?.error}</Text>

  const matchNumbers = [...new Set(rotation.assignments.map((a) => a.matchNumber))].sort((a, b) => a - b)
  const rows: Row[] = matchNumbers.map((n, i) => ({
    matchNumber: n,
    shift: Math.floor(i / shiftLength) + 1,
    cells: Object.fromEntries(rotation.assignments.filter((a) => a.matchNumber === n).map((a) => [a.station, a])),
  }))
  const shiftRange = (shift: number) => {
    const inShift = rows.filter((r) => r.shift === shift)
    return { n: shift, from: inShift[0].matchNumber, to: inShift[inShift.length - 1].matchNumber }
  }
  const mine = rotation.assignments.filter((a) => a.scoutName === scout)
  const payload = encodeAssignments({
    eventKey: event.eventKey,
    scoutName: scout,
    matches: mine.map(({ matchNumber, station, teamNumber }) => ({ matchNumber, station, teamNumber })),
  })

  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('rotationTitle')}
        after={<Badge>{event.eventKey}</Badge>}
        end={
          <Button
            size="sm"
            variant="outline"
            px={{ base: '0', sm: '3.5' }}
            aria-label={t('print')}
            className="no-print"
            onClick={() => window.print()}
          >
            <LuPrinter />
            <Box as="span" hideBelow="sm">
              {t('print')}
            </Box>
          </Button>
        }
      />
      <Card.Root size="sm" className="no-print">
        <Card.Body>
          <Stack gap="3">
            <TitleBar level={2} size="xl" title={t('assignmentQr')} description={t('assignmentQrHint')} />
            <Field.Root>
              <Field.Label>{t('scoutCol')}</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field value={scout} onChange={(e) => setScout(e.target.value)}>
                  {roster.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Text color="fg.muted">{t('assignedTo', { n: mine.length, name: scout })}</Text>
            <QrLoop payload={payload} />
          </Stack>
        </Card.Body>
      </Card.Root>
      <DataTable
        aria-label={t('rotationTitle')}
        rows={rows}
        getRowId={(r) => String(r.matchNumber)}
        groupBy={(r) => String(r.shift)}
        groupLabel={(key) => t('shiftN', shiftRange(Number(key)))}
        columns={[
          { key: 'match', header: '#', numeric: true, priority: 'primary', cell: (r) => r.matchNumber },
          ...STATIONS.map((station) => ({
            key: station,
            header: <Text color={station.startsWith('red') ? 'red.fg' : 'blue.fg'}>{station}</Text>,
            label: station,
            cell: (r: Row) => (
              <Stack gap="0">
                <Text>{r.cells[station].scoutName}</Text>
                <Text color="fg.muted" fontSize="xs" fontVariantNumeric="tabular-nums">
                  {r.cells[station].teamNumber}
                </Text>
              </Stack>
            ),
          })),
        ]}
      />
    </Stack>
  )
}
