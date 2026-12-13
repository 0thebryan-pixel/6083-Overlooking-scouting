// Core: one scout's assignments. The hub turns them into a QR the scout scans once; the phone
// then fills in match, station and team for each match by itself.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { STATIONS, type Station } from './match'

export interface ScoutAssignments {
  eventKey: string
  scoutName: string
  matches: { matchNumber: number; station: Station; teamNumber: number }[]
}

const PREFIX = 'A1'

export function encodeAssignments(a: ScoutAssignments): string {
  const list = a.matches.map((m) => `${m.matchNumber}.${STATIONS.indexOf(m.station)}.${m.teamNumber}`).join(',')
  return compressToEncodedURIComponent([PREFIX, encodeURIComponent(a.eventKey), encodeURIComponent(a.scoutName), list].join('|'))
}

export function decodeAssignments(payload: string): { ok: true; value: ScoutAssignments } | { ok: false; error: string } {
  let text: string | null = null
  try {
    text = decompressFromEncodedURIComponent(payload)
  } catch {
    text = null
  }
  const f = text?.split('|')
  if (!f || f.length !== 4 || f[0] !== PREFIX) return { ok: false, error: 'Not an assignment QR code' }
  const matches = (f[3] === '' ? [] : f[3].split(',')).map((entry) => {
    const [matchNumber, station, teamNumber] = entry.split('.').map(Number)
    return { matchNumber, station: STATIONS[station], teamNumber }
  })
  if (matches.some((m) => !m.station || !m.matchNumber || !m.teamNumber)) return { ok: false, error: 'Damaged assignment QR' }
  return { ok: true, value: { eventKey: decodeURIComponent(f[1]), scoutName: decodeURIComponent(f[2]), matches } }
}

/** The scout's next match to watch, starting from (and including) fromMatch. */
export function nextAssignment(a: ScoutAssignments, fromMatch: number) {
  return [...a.matches].sort((x, y) => x.matchNumber - y.matchNumber).find((m) => m.matchNumber >= fromMatch)
}
