// Front-end: hub "Data" page. Downloads the backup CSV (all records, restorable), the team stats
// CSV and the hub's team notes CSV; restores records (or team notes) from a backup file; and can
// wipe the hub after an event. A "Test data" card fills the hub with made-up records for the
// imported event so every page can be tried before real scouting. When cloud sync is set up in
// Settings, a "Cloud sync" card syncs with the Cloudflare server.
import { useState } from 'react'
import { Alert, Button, Card, Dialog, Field, FileUpload, NumberInput, Portal, Stack, Text } from '@chakra-ui/react'
import { TitleBar, toaster } from '@team6083/ui'
import { LuDownload, LuFlaskConical, LuTrash2, LuUpload } from 'react-icons/lu'
import { notesFromCsv, notesToCsv, recordsFromCsv, recordsToCsv, statsToCsv } from '../core/csv'
import { addRecord } from '../core/records'
import type { Season } from '../core/season'
import { teamStats } from '../core/stats'
import { generateTestData } from '../core/testdata'
import { useLang } from '../i18n/LangContext'
import { CloudSyncCard } from './CloudSyncCard'
import { loadNotes, loadRecords, saveEvent, saveNotes, saveRecords, type StoredEvent } from './storage'
import { useHubData } from './useHubData'

/** Saves text as a file; the BOM makes Excel read Chinese names correctly. */
function download(name: string, text: string) {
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
    setRecords([])
    toaster.create({ title: t('deleted'), type: 'success' })
  }

  if (loading) return null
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
      <CloudSyncCard onSynced={setRecords} />
      <TestDataCard season={season} roster={roster} event={event} count={current.length} onDone={setRecords} />
      <Dialog.Root role="alertdialog">
        <Dialog.Trigger asChild>
          <Button alignSelf="start" variant="outline" colorPalette="red" disabled={current.length === 0}>
            <LuTrash2 /> {t('clearAll')}
          </Button>
        </Dialog.Trigger>
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>{t('clearAll')}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Text>{t('clearAllConfirm', { n: current.length })}</Text>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button variant="outline">{t('cancel')}</Button>
                </Dialog.ActionTrigger>
                <Dialog.ActionTrigger asChild>
                  <Button colorPalette="red" onClick={() => void clearAll()}>
                    <LuTrash2 /> {t('clearAll')}
                  </Button>
                </Dialog.ActionTrigger>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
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
        <Card.Title>{t('testDataTitle')}</Card.Title>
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
              <Dialog.Root role="alertdialog">
                <Dialog.Trigger asChild>
                  <Button variant="outline">
                    <LuFlaskConical /> {t('testDataGenerate')}
                  </Button>
                </Dialog.Trigger>
                <Portal>
                  <Dialog.Backdrop />
                  <Dialog.Positioner>
                    <Dialog.Content>
                      <Dialog.Header>
                        <Dialog.Title>{t('testDataGenerate')}</Dialog.Title>
                      </Dialog.Header>
                      <Dialog.Body>
                        <Text>{t('testDataConfirm', { n: count })}</Text>
                      </Dialog.Body>
                      <Dialog.Footer>
                        <Dialog.ActionTrigger asChild>
                          <Button variant="outline">{t('cancel')}</Button>
                        </Dialog.ActionTrigger>
                        <Dialog.ActionTrigger asChild>
                          <Button onClick={() => void generate()}>
                            <LuFlaskConical /> {t('testDataGenerate')}
                          </Button>
                        </Dialog.ActionTrigger>
                      </Dialog.Footer>
                    </Dialog.Content>
                  </Dialog.Positioner>
                </Portal>
              </Dialog.Root>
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
