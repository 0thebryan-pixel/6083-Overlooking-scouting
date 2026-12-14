// Front-end: hub "Scan" page (laptop). Scans scout QR codes by webcam or handheld scanner,
// shows a colored confirmation for each scan, warns about conflicts, and lists every stored record.
import { useEffect, useRef, useState } from 'react'
import { Alert, Badge, Box, Button, Field, Input, Stack } from '@chakra-ui/react'
import { DataTable, EmptyState, TitleBar } from '@team6083/ui'
import { LuCamera, LuCameraOff, LuInbox } from 'react-icons/lu'
import type { MatchRecord } from '../core/match'
import { findConflicts, recordKey } from '../core/records'
import { ScanPipeline, type ScanResult } from '../core/scan'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { CameraScanner } from '../shared/CameraScanner'
import { loadRecords, saveRecords } from './storage'

export function HubApp({ season }: { season: Season }) {
  const { t } = useLang()
  const [records, setRecords] = useState<MatchRecord[]>([])
  const pipeline = useRef<ScanPipeline | null>(null)
  const [result, setResult] = useState<ScanResult | null>(null)
  const [camera, setCamera] = useState(false)
  const [typed, setTyped] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void loadRecords().then((stored) => {
      pipeline.current = new ScanPipeline(season, stored)
      setRecords(stored)
      setReady(true)
    })
  }, [season])

  const handle = (text: string) => {
    const pipe = pipeline.current
    if (!pipe) return
    const r = pipe.scan(text)
    setResult(r)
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
              header: '',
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
