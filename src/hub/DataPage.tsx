// Front-end: hub "Data" page. Downloads the backup CSV (all records, restorable), the team stats
// CSV, the hub's team notes CSV and the pit scouting CSV; restores records, team notes or pit
// scouting from a backup file; and can wipe the hub after an event. A "Test data" card fills the hub with made-up records for the
// imported event so every page can be tried before real scouting.
import { HoldButton, HubSkeleton } from '../shared/motion'
import { inDemo } from '../guide/demoEnv'
import { useState } from 'react'
import { Alert, Button, Card, Field, FileUpload, NumberInput, Stack, Text } from '@chakra-ui/react'
import { TitleBar, toaster } from '@team6083/ui'
import { LuDownload, LuFlaskConical, LuTrash2, LuUpload } from 'react-icons/lu'
import { notesFromCsv, notesToCsv, recordsFromCsv, recordsToCsv, statsToCsv } from '../core/csv'
import { addRecord } from '../core/records'
import { addPit, pitFromCsv, pitToCsv } from '../core/pit'
import type { Season } from '../core/season'
import { teamStats } from '../core/stats'
import { generateTestData } from '../core/testdata'
import { useLang } from '../i18n/LangContext'
import { loadNotes, loadPits, loadRecords, saveEvent, saveNotes, savePits, saveRecords, type StoredEvent } from './storage'
import { useHubData } from './useHubData'

/** Saves text as a file; the BOM makes Excel read Chinese names correctly. */
function download(name: string, text: string) {
  // Guide demos only pretend to save: no file reaches the computer.
  if (inDemo()) return
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')

export function DataPage({ season, roster }: { season: Season; roster: string[] }) {
  const { t } = useLang()
  const { records: loaded, event, loading } = useHubData()
  const [records, setRecords] = useState<typeof loaded>()
  const [message, setMessage] = useState('')
  const current = records ?? loaded ?? []
  const eventKey = event?.eventKey ?? 'event'

  const restore = async (file: File) => {
    const text = await file.text()
    // A team notes file adds its notes (a note already on this laptop for that team is replaced).
    const notes = notesFromCsv(text)
    if (notes) {
      await saveNotes({ ...(await loadNotes()), ...notes })
      return setMessage(t('notesImported', { n: Object.keys(notes).length }))
    }
    // A pit scouting file merges in (newest form per team wins).
    const pits = pitFromCsv(text)
    if (pits) {
      let list = await loadPits()
      for (const p of pits) list = addPit(list, p).list
      await savePits(list)
      return setMessage(t('pitImported', { n: pits.length }))
    }
    const parsed = recordsFromCsv(text, season)
    if (!parsed.ok) return setMessage(parsed.error)
    let list = await loadRecords()
    const counts = { added: 0, replaced: 0, duplicate: 0 }
    for (const r of parsed.records) {
      const result = addRecord(list, r)
      list = result.records
      counts[result.status]++
    }
    await saveRecords(list)
    setRecords(list)
    setMessage(t('importDone', { added: counts.added, updated: counts.replaced, same: counts.duplicate, skipped: parsed.skipped }))
  }

  const clearAll = async () => {
    await saveRecords([])
    await savePits([])
    setRecords([])
    toaster.create({ title: t('deleted'), type: 'success' })
  }

  if (loading) return <HubSkeleton />
  return (
    <Stack gap="6">
      <TitleBar level={1} title={t('dataTitle')} after={<Text color="fg.muted">{t('recordsN', { n: current.length })}</Text>} />
      <Card.Root size="sm">
        <Card.Body>
          <Stack gap="3" align="start">
            <Text color="fg.muted">{t('exportRecordsHint')}</Text>
            <Button disabled={current.length === 0} onClick={() => download(`scouting-${eventKey}-${stamp()}.csv`, recordsToCsv(current, season))}>
              <LuDownload /> {t('exportRecords')}
            </Button>
            <Button
              variant="outline"
              disabled={current.length === 0}
              onClick={() => download(`team-stats-${eventKey}-${stamp()}.csv`, statsToCsv(teamStats(current, season), season))}
            >
              <LuDownload /> {t('exportStats')}
            </Button>
            <Button variant="outline" onClick={() => void loadNotes().then((n) => download(`team-notes-${eventKey}-${stamp()}.csv`, notesToCsv(n)))}>
              <LuDownload /> {t('exportNotes')}
            </Button>
            {!!season.pit?.length && (
              <Button variant="outline" onClick={() => void loadPits().then((p) => download(`pit-scouting-${eventKey}-${stamp()}.csv`, pitToCsv(p, season.pit ?? [])))}>
                <LuDownload /> {t('pitBackup')}
              </Button>
            )}
          </Stack>
        </Card.Body>
      </Card.Root>
      <Card.Root size="sm">
        <Card.Body>
          <Stack gap="3" align="start">
            <Text color="fg.muted">{t('importBackupHint')}</Text>
            <FileUpload.Root accept=".csv,text/csv" maxFiles={1} onFileAccept={(e) => e.files[0] && void restore(e.files[0])}>
              <FileUpload.HiddenInput aria-label={t('importBackup')} />
              <FileUpload.Trigger asChild>
                <Button variant="outline">
                  <LuUpload /> {t('importBackup')}
                </Button>
              </FileUpload.Trigger>
            </FileUpload.Root>
            {message && (
              <Alert.Root status="info">
                <Alert.Indicator />
                <Alert.Title>{message}</Alert.Title>
              </Alert.Root>
            )}
          </Stack>
        </Card.Body>
      </Card.Root>
      <TestDataCard season={season} roster={roster} event={event} count={current.length} onDone={setRecords} />
      <Stack gap="1" alignSelf="start">
        <HoldButton variant="outline" colorPalette="red" disabled={current.length === 0} holdLabel={t('holdToConfirm')} onConfirm={() => void clearAll()}>
          <LuTrash2 /> {t('clearAll')}
        </HoldButton>
        {current.length > 0 && (
          <Text fontSize="sm" color="fg.muted">
            {t('clearAllConfirm', { n: current.length })} {t('holdToConfirm')}.
          </Text>
        )}
      </Stack>
    </Stack>
  )
}

/** Makes fake records for the imported event (see core/testdata.ts) after a confirm. */
function TestDataCard(props: {
  season: Season
  roster: string[]
  event: StoredEvent | null | undefined
  count: number
  onDone: (records: Awaited<ReturnType<typeof loadRecords>>) => void
}) {
  const { t } = useLang()
  const { season, roster, event, count, onDone } = props
  const played = (event?.schedule ?? []).filter((m) => m.played).map((m) => m.matchNumber)
  const lastPlayed = played.length ? Math.max(...played) : 0
  const [upTo, setUpTo] = useState<number>()
  const [message, setMessage] = useState('')
  const last = Math.min(upTo ?? lastPlayed, lastPlayed)

  const generate = async () => {
    if (!event) return
    const data = generateTestData(event.schedule, season, { eventKey: event.eventKey, roster, playedUpTo: last })
    await saveRecords(data.records)
    await saveEvent({ ...event, schedule: data.schedule, updatedAt: new Date().toISOString() })
    onDone(data.records)
    setMessage(t('testDataDone', { n: data.records.length, event: event.eventKey, last }))
  }

  return (
    <Card.Root size="sm">
      <Card.Header>
        <Card.Title as="h2">{t('testDataTitle')}</Card.Title>
      </Card.Header>
      <Card.Body>
        <Stack gap="3" align="start">
          <Text color="fg.muted">{t('testDataHint')}</Text>
          {lastPlayed === 0 ? (
            <Text color="fg.muted">{t('testDataNeedsEvent')}</Text>
          ) : (
            <>
              <Field.Root maxW="xs">
                <Field.Label>{t('testDataPlayedUpTo')}</Field.Label>
                <NumberInput.Root
                  min={1}
                  max={lastPlayed}
                  value={String(last)}
                  onValueChange={(e) => !Number.isNaN(e.valueAsNumber) && setUpTo(e.valueAsNumber)}
                >
                  <NumberInput.Control />
                  <NumberInput.Input />
                </NumberInput.Root>
                <Field.HelperText>{t('testDataPlayedHint')}</Field.HelperText>
              </Field.Root>
              <Stack gap="1">
                <HoldButton variant="outline" alignSelf="start" holdLabel={t('holdToConfirm')} onConfirm={() => void generate()}>
                  <LuFlaskConical /> {t('testDataGenerate')}
                </HoldButton>
                <Text fontSize="sm" color="fg.muted">
                  {t('testDataConfirm', { n: count })} {t('holdToConfirm')}.
                </Text>
              </Stack>
            </>
          )}
          {message && (
            <Alert.Root status="success">
              <Alert.Indicator />
              <Alert.Title>{message}</Alert.Title>
            </Alert.Root>
          )}
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
