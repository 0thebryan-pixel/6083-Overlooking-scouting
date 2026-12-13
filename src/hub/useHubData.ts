// Front-end: loads the hub's saved records and event data (IndexedDB) for the hub's views.
import { useEffect, useState } from 'react'
import type { MatchRecord } from '../core/match'
import { loadEvent, loadRecords, type StoredEvent } from './storage'

export function useHubData() {
  const [records, setRecords] = useState<MatchRecord[]>()
  const [event, setEvent] = useState<StoredEvent | null>()
  useEffect(() => {
    void Promise.all([loadRecords(), loadEvent()]).then(([r, e]) => {
      setRecords(r)
      setEvent(e ?? null)
    })
  }, [])
  return { records, event, loading: records === undefined || event === undefined }
}
