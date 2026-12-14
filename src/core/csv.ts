// Core: CSV files. recordsToCsv writes one readable row per match record plus a "payload"
// column (the QR text) so recordsFromCsv can restore the hub exactly; statsToCsv exports the team
// table for spreadsheets.
import { summarize, type MatchRecord } from './match'
import { decodeRecord, encodeRecord } from './qr'
import type { Season } from './season'
import { statColumns, type TeamStat } from './stats'

type Cell = string | number | boolean | undefined

export function toCsvLine(cells: Cell[]): string {
  return cells
    .map((c) => {
      const text = c === undefined ? '' : String(c)
      return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
    })
    .join(',')
}

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

export function recordsToCsv(records: MatchRecord[], season: Season): string {
  const metricKeys = statColumns(season).map((c) => c.key)
  const tagIds = season.tags.map((t) => t.id)
  const header = ['event', 'match', 'team', 'station', 'scout', 'practice', 'noShow', 'endgame', ...metricKeys, ...tagIds.map((id) => `tag.${id}`), 'notes', 'start', 'preload', 'review', 'mistake', 'disabled', 'payload']
  const lines = [toCsvLine(header)]
  for (const r of records) {
    const m = summarize(r, season)
    const h = r.header
    lines.push(
      toCsvLine([
        h.eventKey,
        h.matchNumber,
        h.teamNumber,
        h.station,
        h.scoutName,
        h.practice,
        r.noShow,
        r.endgame,
        ...metricKeys.map((k) => m[k]),
        ...tagIds.map((id) => r.tags[id]),
        r.notes,
        r.start ?? '',
        r.preload === undefined ? '' : r.preload,
        r.review ? 'yes' : '',
        r.mistake ?? '',
        r.disabled ? 'yes' : '',
        encodeRecord(r, season),
      ]),
    )
  }
  return lines.join('\n') + '\n'
}

export type CsvImport = { ok: true; records: MatchRecord[]; skipped: number } | { ok: false; error: string }

export function recordsFromCsv(text: string, season: Season): CsvImport {
  const [header, ...rows] = parseCsv(text.replace(/^﻿/, ''))
  const col = header?.indexOf('payload') ?? -1
  const disabledCol = header?.indexOf('disabled') ?? -1
  if (col === -1) return { ok: false, error: 'Not a scouting backup (no "payload" column)' }
  const records: MatchRecord[] = []
  let skipped = 0
  for (const row of rows) {
    if (row.length === 1 && row[0] === '') continue
    const decoded = decodeRecord(row[col] ?? '', season)
    if (decoded.ok) records.push(disabledCol !== -1 && row[disabledCol] === 'yes' ? { ...decoded.record, disabled: true } : decoded.record)
    else skipped++
  }
  return { ok: true, records, skipped }
}

/** Hub team notes (Team page) as their own small CSV, so they can be backed up and restored too. */
export function notesToCsv(notes: Record<number, string>): string {
  const lines = [toCsvLine(['team', 'hubNote'])]
  for (const [team, note] of Object.entries(notes)) if (note.trim()) lines.push(toCsvLine([team, note]))
  return lines.join('\n') + '\n'
}

/** Reads a team notes CSV; undefined when the file is something else (e.g. a records backup). */
export function notesFromCsv(text: string): Record<number, string> | undefined {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''))
  if (!header || header[0] !== 'team' || header[1] !== 'hubNote') return undefined
  const out: Record<number, string> = {}
  for (const row of rows) if (Number(row[0]) > 0 && row[1]) out[Number(row[0])] = row[1]
  return out
}

export function statsToCsv(stats: TeamStat[], season: Season): string {
  const cols = statColumns(season)
  const tagIds = season.tags.map((t) => t.id)
  const header = ['team', 'matches', 'noShows', ...cols.flatMap((c) => [`${c.key}.avg`, `${c.key}.median`, `${c.key}.max`]), ...tagIds.map((id) => `tag.${id}`)]
  const lines = [toCsvLine(header)]
  for (const s of stats) {
    lines.push(
      toCsvLine([
        s.team,
        s.matches,
        s.noShows,
        ...cols.flatMap((c) => [s.metrics[c.key].avg, s.metrics[c.key].median, s.metrics[c.key].max]),
        ...tagIds.map((id) => s.tags[id]),
      ]),
    )
  }
  return lines.join('\n') + '\n'
}
