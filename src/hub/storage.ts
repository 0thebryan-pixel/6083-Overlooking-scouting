// Front-end: hub storage. Keeps all match records in the laptop browser's IndexedDB so they
// survive refreshes and restarts. (CSV backup to USB comes in T11.)
import { get, set } from 'idb-keyval'
import type { MatchRecord } from '../core/match'

const RECORDS_KEY = 'hub.records'

export async function loadRecords(): Promise<MatchRecord[]> {
  return (await get<MatchRecord[]>(RECORDS_KEY)) ?? []
}

export async function saveRecords(records: MatchRecord[]): Promise<void> {
  await set(RECORDS_KEY, records)
}
