// Core: the hub's collection of match records. Decides whether a scanned record is new,
// a harmless re-scan (duplicate), or a corrected copy that replaces the old one. Also finds
// conflicts (two scouts entering the same team in the same match) and edits one record.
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
  const { disabled, ...existing } = records[index]
  if (JSON.stringify(existing) === JSON.stringify(incoming)) return { records, status: 'duplicate' }
  const next = [...records]
  next[index] = incoming
  return { records: next, status: 'replaced' }
}

/** Groups of enabled records that claim the same team in the same match (2+ per group). */
export function findConflicts(records: MatchRecord[]): MatchRecord[][] {
  const groups = new Map<string, MatchRecord[]>()
  for (const r of records) {
    if (r.disabled) continue
    const h = r.header
    const key = [h.eventKey, h.practice ? 'p' : 'q', h.matchNumber, h.teamNumber].join('|')
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups.values()].filter((g) => g.length > 1)
}

/** Swaps `old` (matched by its key) for `updated`, e.g. after the hub fixes a header. */
export function updateRecord(records: MatchRecord[], old: MatchRecord, updated: MatchRecord): MatchRecord[] {
  const key = recordKey(old.header)
  return records.map((r) => (recordKey(r.header) === key ? updated : r))
}
