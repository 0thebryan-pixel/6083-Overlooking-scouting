// Front-end: hub "Event" tab. Downloads teams + schedule + score breakdowns from TBA (needs
// internet, e.g. phone USB tether), or takes a pasted schedule when TBA is unreachable.
import { useEffect, useState } from 'react'
import { fetchEvent, parseScheduleText } from '../core/tba'
import { useLang } from '../i18n/LangContext'
import { loadEvent, saveEvent, type StoredEvent } from './storage'

const API_KEY_STORAGE = 'hub.tbaKey'

export function EventPanel({ defaultEventKey, onChange }: { defaultEventKey: string; onChange?: (e: StoredEvent) => void }) {
  const { t } = useLang()
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(API_KEY_STORAGE) ?? '')
  const [eventKey, setEventKey] = useState(defaultEventKey)
  const [pasted, setPasted] = useState('')
  const [event, setEvent] = useState<StoredEvent>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void loadEvent().then((e) => {
      if (e) {
        setEvent(e)
        setEventKey(e.eventKey)
      }
    })
  }, [])

  const store = async (e: StoredEvent) => {
    await saveEvent(e)
    setEvent(e)
    setError('')
    onChange?.(e)
  }

  const download = async () => {
    localStorage.setItem(API_KEY_STORAGE, apiKey)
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

  return (
    <section className="stack">
      <p>
        {event
          ? t('eventLoaded', {
              event: event.eventKey,
              matches: event.schedule.length,
              teams: event.teams.length,
              source: event.source,
              time: new Date(event.updatedAt).toLocaleString(),
            })
          : t('noEvent')}
      </p>
      <label>
        {t('eventKey')}
        <input value={eventKey} onChange={(e) => setEventKey(e.target.value.trim())} />
      </label>
      <label>
        {t('tbaKey')}
        <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value.trim())} />
      </label>
      <button className="primary" disabled={!apiKey || !eventKey || busy} onClick={download}>
        {t('download')}
      </button>
      <label>
        {t('pasteSchedule')}
        <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} />
      </label>
      <button disabled={!pasted.trim() || !eventKey} onClick={usePasted}>
        {t('usePasted')}
      </button>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
