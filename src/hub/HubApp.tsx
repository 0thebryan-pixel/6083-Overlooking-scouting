// Front-end: hub "Scan" page (laptop). Scans scout QR codes by webcam or handheld scanner,
// shows a colored confirmation for each scan, warns about conflicts, and lists every stored record.
// Pit scouting codes are saved too, with how many event teams still need a pit form.
import { useEffect, useRef, useState } from 'react'
import { Alert, Badge, Box, chakra, Button, Field, Input, Stack } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar } from '@team6083/ui'
import { LuCamera, LuCameraOff, LuInbox } from 'react-icons/lu'
import type { MatchRecord } from '../core/match'
import { findConflicts, recordKey } from '../core/records'
import { ScanPipeline, type ScanResult } from '../core/scan'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { CameraScanner } from '../shared/CameraScanner'
import { HubSkeleton } from '../shared/motion'
import { loadEvent, loadPits, loadRecords, savePits, saveRecords } from './storage'

export function HubApp({ season }: { season: Season }) {
  const { t } = useLang()
  const [records, setRecords] = useState<MatchRecord[]>([])
  const pipeline = useRef<ScanPipeline | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [camera, setCamera] = useState(false)
  const [typed, setTyped] = useState('')
  const [ready, setReady] = useState(false)
  const [pitTeams, setPitTeams] = useState<number[]>([])
  const [eventTeams, setEventTeams] = useState<number[]>([])

  useEffect(() => {
    // Everything loads together and the page below the scan box waits for it (a skeleton if slow):
    // showing the record table first and the pit/conflict boxes a moment later pushed the table
    // down (layout shift 0.19 on a phone).
    void Promise.all([loadRecords(), loadPits(), loadEvent()]).then(([stored, pits, event]) => {
      pipeline.current = new ScanPipeline(season, stored, pits)
      setPitTeams(pits.map((p) => p.teamNumber))
      setEventTeams((event?.teams ?? []).map((t) => t.number).sort((a, b) => a - b))
      setRecords(stored)
      setReady(true)
    })
  }, [season])

  const handle = (text: string) => {
    const pipe = pipeline.current
    if (!pipe) return
    const r = pipe.scan(text)
    setResult(r)
    if (r.kind === 'pit' && (r.status === 'added' || r.status === 'replaced')) {
      void savePits(pipe.pits)
      setPitTeams(pipe.pits.map((p) => p.teamNumber))
    }
    if (r.kind === 'saved' && r.status !== 'duplicate') {
      setRecords(pipe.records)
      void saveRecords(pipe.records)
    }
  }

  const conflicts = findConflicts(records).length
  const sorted = [...records].sort(
    (a, b) => a.header.matchNumber - b.header.matchNumber || a.header.station.localeCompare(b.header.station),
  )

  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('scanTitle')}
        end={
          <Button
            size="sm"
            px={{ base: '0', sm: '3.5' }}
            aria-label={camera ? t('cameraOff') : t('cameraOn')}
            disabled={!ready}
            onClick={() => {
              // A message from the last scan should not linger once the camera is off.
              if (camera) setResult(null)
              setCamera(!camera)
            }}
          >
            {camera ? <LuCameraOff /> : <LuCamera />}
            <Box as="span" hideBelow="sm">
              {camera ? t('cameraOff') : t('cameraOn')}
            </Box>
          </Button>
        }
      />
      {camera && <CameraScanner onText={handle} />}
      <Field.Root>
        <Field.Label>{t('pasteHint')}</Field.Label>
        <Input
          value={typed}
          disabled={!ready}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && typed.trim()) {
              handle(typed)
              setTyped('')
            }
          }}
        />
      </Field.Root>
      {result && <ScanAlert result={result} />}
      {!ready ? (
        <HubSkeleton />
      ) : (
      <>
      {!!season.pit?.length && (pitTeams.length > 0 || eventTeams.length > 0) && (
        <PitProgress done={pitTeams} teams={eventTeams} />
      )}
      {conflicts > 0 && (
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Title>{t('conflictsOnScan', { n: conflicts })}</Alert.Title>
          <Button asChild size="xs" variant="outline" ms="auto">
            <a href="#/hub/check">{t('openCheck')}</a>
          </Button>
        </Alert.Root>
      )}
      <Stack gap="3">
        <TitleBar title={t('records')} after={<Badge>{records.length}</Badge>} />
        <DataTable
          aria-label={t('recordsN', { n: records.length })}
          rows={sorted}
          getRowId={(r) => recordKey(r.header)}
          emptyCell="—"
          empty={<EmptyState icon={<LuInbox />} title={t('noRecords')} description={t('noRecordsHint')} />}
          columns={[
            { key: 'match', header: '#', numeric: true, cell: (r) => r.header.matchNumber },
            { key: 'team', header: t('team'), priority: 'primary', numeric: true, cell: (r) => r.header.teamNumber },
            { key: 'station', header: t('station'), cell: (r) => r.header.station },
            { key: 'scout', header: t('scoutCol'), cell: (r) => r.header.scoutName },
            {
              key: 'flags',
              // Screen-reader-only header: an empty column header is announced as nothing.
              header: <chakra.span srOnly>{t('flagsCol')}</chakra.span>,
              priority: 'secondary',
              cell: (r) =>
                r.header.practice || r.noShow ? (
                  <Stack direction="row" gap="1">
                    {r.header.practice && <Badge colorPalette="purple">{t('practice')}</Badge>}
                    {r.noShow && <Badge colorPalette="orange">{t('noShow')}</Badge>}
                  </Stack>
                ) : null,
            },
          ]}
        />
      </Stack>
      </>
      )}
    </Stack>
  )
}

function ScanAlert({ result }: { result: ScanResult }) {
  const { t } = useLang()
  let status: 'success' | 'warning' | 'info' | 'error'
  let text: string
  if (result.kind === 'error') {
    status = 'error'
    text = result.error
  } else if (result.kind === 'progress') {
    status = 'info'
    text = t('scanProgress', { have: result.have, total: result.total })
  } else if (result.kind === 'pit') {
    status = result.status === 'added' || result.status === 'replaced' ? 'success' : 'warning'
    const key = { added: 'pitSaved', replaced: 'pitReplaced', duplicate: 'pitDuplicate', older: 'pitOlder' } as const
    text = t(key[result.status], { team: result.teamNumber })
  } else {
    const vars = { match: result.matchNumber, team: result.teamNumber, scout: result.scoutName }
    status = result.status === 'duplicate' ? 'warning' : 'success'
    text = t(result.status === 'added' ? 'scanAdded' : result.status === 'duplicate' ? 'scanDuplicate' : 'scanReplaced', vars)
  }
  return (
    <Alert.Root status={status} size="lg" role="status">
      <Alert.Indicator />
      <Alert.Title fontSize="lg">{text}</Alert.Title>
    </Alert.Root>
  )
}

/** How many event teams have a pit form on the hub, and which are still missing. */
function PitProgress({ done, teams }: { done: number[]; teams: number[] }) {
  const { t } = useLang()
  const missing = teams.filter((n) => !done.includes(n))
  return (
    <Alert.Root status={teams.length > 0 && missing.length === 0 ? 'success' : 'info'}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{t('pitProgress', { n: teams.length ? teams.length - missing.length : done.length, total: teams.length || done.length })}</Alert.Title>
        {missing.length > 0 && <Alert.Description>{t('pitMissing', { teams: missing.join(', ') })}</Alert.Description>}
      </Alert.Content>
    </Alert.Root>
  )
}
