// Front-end: hub Data page "Cloud sync" card, shown only when a key is saved in Settings.
// One button: push this laptop's new or edited records, pull what other devices added, save the merged list.
// Also shares the imported event: uploads it, or downloads it when this laptop has none.
import { useState } from 'react'
import { Alert, Button, Card, Stack, Text } from '@chakra-ui/react'
import { LuRefreshCw } from 'react-icons/lu'
import { CloudError, cloudClient, syncRecords } from '../core/cloud'
import type { MatchRecord } from '../core/match'
import { useLang } from '../i18n/LangContext'
import { cloudEnabled, loadCloudConfig, loadCloudSent, loadCloudSince, saveCloudSent, saveCloudSince } from '../settings/cloudConfig'
import { loadEvent, loadRecords, saveEvent, saveRecords, type StoredEvent } from './storage'

export function CloudSyncCard({ onSynced, fetchFn }: { onSynced: (records: MatchRecord[]) => void; fetchFn?: typeof fetch }) {
  const { t } = useLang()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string }>()
  const [last, setLast] = useState(loadCloudSince)
  const cfg = loadCloudConfig()
  if (!cloudEnabled(cfg)) return null

  const sync = async () => {
    setBusy(true)
    try {
      const client = cloudClient(cfg, fetchFn)
      const { role } = await client.health()
      if (role === 'none') throw new CloudError(t('cloudBadKey'), 401)
      const canWrite = role === 'write'
      const res = await syncRecords(await loadRecords(), client, loadCloudSince(), canWrite, loadCloudSent())
      await saveRecords(res.records)
      const event = await loadEvent()
      if (event && canWrite) await client.putState('event', event)
      else if (!event) {
        const remote = await client.getState<StoredEvent>('event')
        if (remote.data) await saveEvent(remote.data)
      }
      saveCloudSince(res.time)
      saveCloudSent(res.sent)
      setLast(res.time)
      onSynced(res.records)
      const sent = res.pushed ? res.pushed.added + res.pushed.replaced : 0
      setResult({ ok: true, text: t('cloudSyncDone', { sent, added: res.pulled.added, updated: res.pulled.replaced }) })
    } catch (err) {
      setResult({ ok: false, text: t('cloudFailed', { error: err instanceof Error ? err.message : String(err) }) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card.Root size="sm">
      <Card.Header>
        <Card.Title>{t('cloudTitle')}</Card.Title>
      </Card.Header>
      <Card.Body>
        <Stack gap="3" align="start">
          <Text color="fg.muted">{t('cloudSyncHint')}</Text>
          <Button loading={busy} onClick={() => void sync()}>
            <LuRefreshCw /> {t('cloudSyncNow')}
          </Button>
          {last > 0 && (
            <Text fontSize="xs" color="fg.muted">
              {t('cloudLastSync', { time: new Date(last).toLocaleString() })}
            </Text>
          )}
          {result && (
            <Alert.Root status={result.ok ? 'success' : 'error'} size="sm">
              <Alert.Indicator />
              <Alert.Title>{result.text}</Alert.Title>
            </Alert.Root>
          )}
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
