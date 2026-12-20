// Front-end: hub "Event" page. Downloads teams + schedule + score breakdowns from TBA (needs
// internet, e.g. phone USB tether), or takes a pasted schedule when TBA is unreachable.
import { HubSkeleton, ProgressButton } from '../shared/motion'
import { local } from '../shared/kv'
import { useEffect, useState } from 'react'
import { Alert, Button, Card, Field, Input, Stack, Text, Textarea } from '@chakra-ui/react'
import { FactList, TitleBar } from '@team6083/ui'
import { LuDownload } from 'react-icons/lu'
import { fetchEvent, parseScheduleText } from '../core/tba'
import { useLang } from '../i18n/LangContext'
import { loadEvent, saveEvent, type StoredEvent } from './storage'

const API_KEY_STORAGE = 'hub.tbaKey'

export function EventPanel({ defaultEventKey, onChange }: { defaultEventKey: string; onChange?: (e: StoredEvent) => void }) {
  const { t } = useLang()
  const [apiKey, setApiKey] = useState(() => local.get(API_KEY_STORAGE) ?? '')
  const [eventKey, setEventKey] = useState(defaultEventKey)
  const [pasted, setPasted] = useState('')
  const [event, setEvent] = useState<StoredEvent>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // The page waits for the saved event: drawing "No event" first and the 5-line summary a moment
  // later pushed the whole form down (layout shift 0.14 on a phone).
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    void loadEvent().then((e) => {
      if (e) {
        setEvent(e)
        setEventKey(e.eventKey)
      }
      setLoaded(true)
    })
  }, [])

  const store = async (e: StoredEvent) => {
    await saveEvent(e)
    setEvent(e)
    setError('')
    onChange?.(e)
  }

  const download = async () => {
    local.set(API_KEY_STORAGE, apiKey)
    setBusy(true)
    try {
      const { schedule, teams } = await fetchEvent(eventKey, apiKey)
      await store({ eventKey, schedule, teams, source: 'tba', updatedAt: new Date().toISOString() })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const usePasted = async () => {
    const result = parseScheduleText(pasted)
    if (!result.ok) return setError(result.error)
    const numbers = [...new Set(result.schedule.flatMap((m) => Object.values(m.teams)))].sort((a, b) => a - b)
    await store({
      eventKey,
      schedule: result.schedule,
      teams: numbers.map((number) => ({ number, name: '' })),
      source: 'pasted',
      updatedAt: new Date().toISOString(),
    })
  }

  if (!loaded) return <HubSkeleton />
  return (
    <Stack gap="6">
      <TitleBar level={1} title={t('tabEventTitle')} />
      <Card.Root size="sm">
        <Card.Body>
          {event ? (
            <FactList
              items={[
                { label: t('eventKey'), value: event.eventKey },
                { label: t('matches'), value: event.schedule.length },
                { label: t('teams'), value: event.teams.length },
                { label: t('source'), value: event.source === 'tba' ? 'TBA' : t('usePasted') },
                { label: t('updated'), value: new Date(event.updatedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) },
              ]}
            />
          ) : (
            <Text color="fg.muted">{t('noEvent')}</Text>
          )}
        </Card.Body>
      </Card.Root>
      <Stack gap="3">
        <TitleBar title="The Blue Alliance" />
        <Field.Root>
          <Field.Label>{t('eventKey')}</Field.Label>
          <Input value={eventKey} onChange={(e) => setEventKey(e.target.value.trim())} />
        </Field.Root>
        <Field.Root>
          <Field.Label>{t('tbaKey')}</Field.Label>
          <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value.trim())} />
        </Field.Root>
        <ProgressButton alignSelf="start" busy={busy} disabled={!apiKey || !eventKey} onClick={download}>
          <LuDownload /> {t('download')}
        </ProgressButton>
      </Stack>
      <Stack gap="3">
        <Field.Root>
          <Field.Label>{t('pasteSchedule')}</Field.Label>
          <Textarea rows={6} fontFamily="mono" value={pasted} onChange={(e) => setPasted(e.target.value)} />
        </Field.Root>
        <Button alignSelf="start" variant="outline" disabled={!pasted.trim() || !eventKey} onClick={usePasted}>
          {t('usePasted')}
        </Button>
      </Stack>
      {error && (
        <Alert.Root status="error">
          <Alert.Indicator />
          <Alert.Title>{error}</Alert.Title>
        </Alert.Root>
      )}
    </Stack>
  )
}
