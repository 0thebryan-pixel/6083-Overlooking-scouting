// Front-end: Settings "Cloud sync (Cloudflare)" card. Saves the server address and team key on
// this device and can test them against the server's /api/health. Blank key = cloud sync off.
import { useState } from 'react'
import { Alert, Button, Card, Field, HStack, Input, Stack } from '@chakra-ui/react'
import { TitleBar, toaster } from '@team6083/ui'
import { LuCheck, LuPlugZap } from 'react-icons/lu'
import { CloudError, cloudClient } from '../core/cloud'
import { useLang } from '../i18n/LangContext'
import { loadCloudConfig, saveCloudConfig } from './cloudConfig'

export function CloudCard({ fetchFn }: { fetchFn?: typeof fetch }) {
  const { t } = useLang()
  const [saved, setSaved] = useState(loadCloudConfig)
  const [draft, setDraft] = useState(saved)
  const [result, setResult] = useState<{ status: 'success' | 'warning' | 'error'; text: string }>()
  const changed = draft.url.trim() !== saved.url || draft.key.trim() !== saved.key

  const test = async () => {
    try {
      const client = cloudClient(draft, fetchFn)
      const health = await client.health()
      if (health.role === 'none') return setResult({ status: 'warning', text: t('cloudBadKey') })
      setResult({ status: 'success', text: t(health.role === 'write' ? 'cloudOkWrite' : 'cloudOkRead') })
    } catch (err) {
      setResult({ status: 'error', text: t('cloudFailed', { error: err instanceof CloudError ? err.message : String(err) }) })
    }
  }

  return (
    <Card.Root size="sm">
      <Card.Header>
        <TitleBar level={3} title={t('cloudTitle')} description={t('cloudHint')} />
      </Card.Header>
      <Card.Body>
        <Stack gap="4">
          <Field.Root>
            <Field.Label>{t('cloudUrl')}</Field.Label>
            <Input value={draft.url} placeholder="https://overlooking-scouting.<name>.workers.dev" onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
            <Field.HelperText>{t('cloudUrlHint')}</Field.HelperText>
          </Field.Root>
          <Field.Root>
            <Field.Label>{t('cloudKey')}</Field.Label>
            <Input type="password" autoComplete="off" value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} />
            <Field.HelperText>{t('cloudKeyHint')}</Field.HelperText>
          </Field.Root>
          {result && (
            <Alert.Root status={result.status} size="sm">
              <Alert.Indicator />
              <Alert.Title>{result.text}</Alert.Title>
            </Alert.Root>
          )}
          <HStack justify="end" gap="2">
            <Button variant="outline" disabled={!draft.key.trim()} onClick={() => void test()}>
              <LuPlugZap /> {t('cloudTest')}
            </Button>
            <Button
              disabled={!changed}
              onClick={() => {
                saveCloudConfig(draft)
                const next = loadCloudConfig()
                setSaved(next)
                setDraft(next)
                toaster.create({ title: next.key ? t('cloudSaved') : t('cloudOff'), type: 'success' })
              }}
            >
              <LuCheck /> {t('cloudSave')}
            </Button>
          </HStack>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}
