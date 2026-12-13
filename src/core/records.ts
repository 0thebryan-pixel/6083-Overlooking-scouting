// Core: the hub's collection of match records. Decides whether a scanned record is new,
// a harmless re-scan (duplicate), or a corrected copy that replaces the old one.
import type { MatchHeader, MatchRecord } from './match'

/** One record per event + match + station + scout, kept apart for practice entries. */
export function recordKey(h: MatchHeader): string {
  return [h.eventKey, h.practice ? 'p' : 'q', h.matchNumber, h.station, h.scoutName].join('|')
}

export type AddStatus = 'added' | 'duplicate' | 'replaced'

export function addRecord(records: MatchRecord[], incoming: MatchRecord): { records: MatchRecord[]; status: AddStatus } {
  const key = recordKey(incoming.header)
  const index = records.findIndex((r) => recordKey(r.header) === key)
  if (index === -1) return { records: [...records, incoming], status: 'added' }
  if (JSON.stringify(records[index]) === JSON.stringify(incoming)) return { records, status: 'duplicate' }
  const next = [...records]
  next[index] = incoming
  return { records: next, status: 'replaced' }
}
