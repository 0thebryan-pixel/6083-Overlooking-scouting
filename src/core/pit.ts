// Core: pit scouting records. One record per team, filled in at the team's pit on a phone and sent
// to the hub by QR (same looping frames as match QRs). Answers are keyed by question id, so a
// question added or removed later does not break older codes. The hub keeps the newest per team.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { parseCsv, toCsvLine } from './csv'
import type { PitQuestion } from './season'

export type PitAnswer = string | number | boolean

export interface PitRecord {
  eventKey: string
  teamNumber: number
  scoutName: string
  answers: Record<string, PitAnswer>
  notes: string
  /** The scout took robot photos (they go to the team's shared Drive folder, not into the QR). */
  photos: boolean
  /** When the scout made the QR (ISO time); the newer record wins on the hub. */
  savedAt: string
}

const PREFIX = 'P1'

export function encodePit(r: PitRecord): string {
  const body = { e: r.eventKey, t: r.teamNumber, s: r.scoutName, a: r.answers, n: r.notes, p: r.photos ? 1 : 0, d: r.savedAt }
  return compressToEncodedURIComponent(PREFIX + JSON.stringify(body))
}

/** True when a scanned payload is a pit record (match records use a different format). */
export function isPitPayload(payload: string): boolean {
  return (decompressFromEncodedURIComponent(payload) ?? '').startsWith(PREFIX + '{')
}

export function decodePit(payload: string): { ok: true; record: PitRecord } | { ok: false; error: string } {
  const text = decompressFromEncodedURIComponent(payload) ?? ''
  if (!text.startsWith(PREFIX + '{')) return { ok: false, error: 'Not a pit scouting code' }
  try {
    const b = JSON.parse(text.slice(PREFIX.length))
    const teamNumber = Number(b.t)
    if (!Number.isInteger(teamNumber) || teamNumber <= 0) return { ok: false, error: 'Pit code has no team number' }
    return {
      ok: true,
      record: {
        eventKey: String(b.e ?? ''),
        teamNumber,
        scoutName: String(b.s ?? ''),
        answers: b.a && typeof b.a === 'object' ? b.a : {},
        notes: String(b.n ?? ''),
        photos: b.p === 1,
        savedAt: String(b.d ?? ''),
      },
    }
  } catch {
    return { ok: false, error: 'Pit code is damaged' }
  }
}

export type PitAddStatus = 'added' | 'replaced' | 'duplicate' | 'older'

/** Adds a pit record, keeping one per team: a newer one replaces the old, an older one is ignored. */
export function addPit(list: PitRecord[], r: PitRecord): { list: PitRecord[]; status: PitAddStatus } {
  const old = list.find((p) => p.teamNumber === r.teamNumber)
  if (!old) return { list: [...list, r], status: 'added' }
  if (encodePit(old) === encodePit(r)) return { list, status: 'duplicate' }
  if (old.savedAt > r.savedAt) return { list, status: 'older' }
  return { list: list.map((p) => (p === old ? r : p)), status: 'replaced' }
}

/** An answer as display text, e.g. "120 lb", "Yes"; empty when unanswered. */
export function formatPitAnswer(q: PitQuestion, v: PitAnswer | undefined, yesNo: [string, string]): string {
  if (v === undefined || v === '') return ''
  if (q.kind === 'yesno') return v ? yesNo[0] : yesNo[1]
  if (q.kind === 'number' && q.unit) return `${v} ${q.unit}`
  return String(v)
}

/** Groups questions by category, in config order (no category = "Other"). */
export function pitSections(questions: PitQuestion[]): { category: string; questions: PitQuestion[] }[] {
  const out: { category: string; questions: PitQuestion[] }[] = []
  for (const q of questions) {
    const category = q.category ?? 'Other'
    const section = out.find((s) => s.category === category)
    if (section) section.questions.push(q)
    else out.push({ category, questions: [q] })
  }
  return out
}

/** Pit records as a CSV for backup and spreadsheets: one row per team, one column per question,
 *  plus the QR payload so a restore brings back exactly what was scanned. */
export function pitToCsv(pits: PitRecord[], questions: PitQuestion[]): string {
  const lines = [toCsvLine(['pitTeam', 'scout', 'event', 'savedAt', 'photos', 'notes', ...questions.map((q) => q.id), 'payload'])]
  for (const p of [...pits].sort((a, b) => a.teamNumber - b.teamNumber)) {
    const answers = questions.map((q) => {
      const v = p.answers[q.id]
      return v === undefined ? '' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v)
    })
    lines.push(toCsvLine([p.teamNumber, p.scoutName, p.eventKey, p.savedAt, p.photos ? 'yes' : 'no', p.notes, ...answers, encodePit(p)]))
  }
  return lines.join('\n') + '\n'
}

/** Reads a pit CSV backup; undefined when the file is something else. */
export function pitFromCsv(text: string): PitRecord[] | undefined {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''))
  if (!header || header[0] !== 'pitTeam') return undefined
  const col = header.indexOf('payload')
  const out: PitRecord[] = []
  for (const row of rows) {
    const decoded = decodePit(row[col] ?? '')
    if (decoded.ok) out.push(decoded.record)
  }
  return out
}
