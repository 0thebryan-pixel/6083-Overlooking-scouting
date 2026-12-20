// Front-end: hub storage. Keeps all match records in the laptop browser's IndexedDB so they
// survive refreshes and restarts, plus the downloaded event schedule, pick list, notes and pit scouting.
import { db } from '../shared/kv'
import type { MatchRecord } from '../core/match'
import type { PickRow } from '../core/picklist'
import type { PitRecord } from '../core/pit'
import type { SbPredictions } from '../core/statbotics'
import type { EventTeam, ScheduledMatch } from '../core/tba'

const RECORDS_KEY = 'hub.records'

export async function loadRecords(): Promise<MatchRecord[]> {
  return (await db.get<MatchRecord[]>(RECORDS_KEY)) ?? []
}

export async function saveRecords(records: MatchRecord[]): Promise<void> {
  await db.set(RECORDS_KEY, records)
}

const EVENT_KEY = 'hub.event'

/** Event data saved on the hub so it works offline after one download. */
export interface StoredEvent {
  eventKey: string
  schedule: ScheduledMatch[]
  teams: EventTeam[]
  source: 'tba' | 'pasted'
  updatedAt: string
}

export async function loadEvent(): Promise<StoredEvent | undefined> {
  return db.get<StoredEvent>(EVENT_KEY)
}

export async function saveEvent(event: StoredEvent): Promise<void> {
  await db.set(EVENT_KEY, event)
}

const PICKLIST_KEY = 'hub.picklist'

/** Pick list state the hub user sets: weights, manual order (team numbers and named divider
 * rows), picked / do-not-pick marks, and the order as it was when locked before alliance selection. */
export interface StoredPicklist {
  weights: Record<string, number>
  order: PickRow[]
  picked: number[]
  dnp: number[]
  locked?: number[]
}

export async function loadPicklist(): Promise<StoredPicklist | undefined> {
  return db.get<StoredPicklist>(PICKLIST_KEY)
}

export async function savePicklist(p: StoredPicklist): Promise<void> {
  await db.set(PICKLIST_KEY, p)
}

const STATBOTICS_KEY = 'hub.statbotics'

/** Statbotics predictions saved on the hub, with when they were fetched or pasted. */
export interface StoredStatbotics {
  eventKey: string
  updatedAt: string
  matches: SbPredictions
}

export async function loadStatbotics(): Promise<StoredStatbotics | undefined> {
  return db.get<StoredStatbotics>(STATBOTICS_KEY)
}

export async function saveStatbotics(sb: StoredStatbotics): Promise<void> {
  await db.set(STATBOTICS_KEY, sb)
}

const NOTES_KEY = 'hub.notes'

/** Hub notes per team (Team page "Notes" box). */
export async function loadNotes(): Promise<Record<number, string>> {
  return (await db.get<Record<number, string>>(NOTES_KEY)) ?? {}
}

export async function saveNotes(notes: Record<number, string>): Promise<void> {
  await db.set(NOTES_KEY, notes)
}

const PIT_KEY = 'hub.pit'

/** Pit scouting records scanned on the hub (newest one per team). */
export async function loadPits(): Promise<PitRecord[]> {
  return (await db.get<PitRecord[]>(PIT_KEY)) ?? []
}

export async function savePits(pits: PitRecord[]): Promise<void> {
  await db.set(PIT_KEY, pits)
}
