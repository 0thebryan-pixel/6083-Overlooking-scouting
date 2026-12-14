// Core: QR transfer. encodeRecord/decodeRecord turn a match record into short text using the
// season's 1-2 letter codes plus lz-string compression. toFrames/FrameAssembler split long text
// into several looping QR frames and rebuild it on the hub, checked by a CRC32 checksum.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { STATIONS, type LoggedAction, type MatchRecord } from './match'
import type { Season } from './season'

const FORMAT_VERSION = '1'
const FRAME_PREFIX = 'S6083'

// Tenths of a second as an integer keeps numbers short and exact.
const toTenths = (n: number) => String(Math.round(n * 10))
const fromTenths = (s: string) => Number(s) / 10
const esc = encodeURIComponent

export function encodeRecord(r: MatchRecord, season: Season): string {
  const actionCode = new Map(season.actions.map((a) => [a.id, a.code]))
  const phaseIndex = new Map(season.phases.map((p, i) => [p.id, i]))
  const tagCode = new Map(season.tags.map((t) => [t.id, t.code]))
  const h = r.header
  const log = r.log
    .map((a) => {
      const parts = [actionCode.get(a.action), phaseIndex.get(a.phase), toTenths(a.t)]
      if (a.dur !== undefined) parts.push(toTenths(a.dur))
      return parts.join('.')
    })
    .join(',')
  const incap = r.incap.map((i) => `${toTenths(i.start)}-${i.end === undefined ? '' : toTenths(i.end)}`).join(',')
  const tags = Object.entries(r.tags)
    .map(([id, v]) => `${tagCode.get(id)}${typeof v === 'boolean' ? (v ? 'y' : 'n') : v}`)
    .join(',')
  const endgame = season.endgame.find((o) => o.id === r.endgame)?.code ?? ''
  const fields = [
    FORMAT_VERSION,
    season.year,
    esc(h.eventKey),
    h.matchNumber,
    h.teamNumber,
    STATIONS.indexOf(h.station),
    esc(h.scoutName),
    h.practice ? 1 : 0,
    r.noShow ? 1 : 0,
    endgame,
    tags,
    incap,
    log,
    esc(r.notes),
  ]
  // Optional extras ride in a 15th field, left off when empty so older codes encode the same.
  const extras = [
    r.start !== undefined ? `s=${esc(r.start)}` : '',
    r.preload !== undefined ? `p=${r.preload ? 1 : 0}` : '',
    r.review ? 'r=1' : '',
    r.mistake ? `m=${esc(r.mistake)}` : '',
  ].filter(Boolean)
  if (extras.length > 0) fields.push(extras.join(';'))
  return compressToEncodedURIComponent(fields.join('|'))
}

export type DecodeResult = { ok: true; record: MatchRecord } | { ok: false; error: string }

export function decodeRecord(payload: string, season: Season): DecodeResult {
  let text: string | null
  try {
    text = decompressFromEncodedURIComponent(payload)
  } catch {
    text = null
  }
  if (!text) return { ok: false, error: 'Not a scouting QR code' }
  const f = text.split('|')
  if ((f.length !== 14 && f.length !== 15) || f[0] !== FORMAT_VERSION) return { ok: false, error: 'Unknown QR format' }
  if (Number(f[1]) !== season.year) {
    return { ok: false, error: `QR is for season ${f[1]}, hub is on season ${season.year}` }
  }
  try {
    const actionByCode = new Map(season.actions.map((a) => [a.code, a.id]))
    const tagByCode = new Map(season.tags.map((t) => [t.code, t]))
    const station = STATIONS[Number(f[5])]
    if (!station) throw new Error('bad station')
    const log: LoggedAction[] = splitList(f[12]).map((entry) => {
      const [code, phase, t, dur] = entry.split('.')
      const action = actionByCode.get(code)
      const phaseDef = season.phases[Number(phase)]
      if (!action || !phaseDef) throw new Error(`bad log entry ${entry}`)
      const out: LoggedAction = { action, phase: phaseDef.id, t: fromTenths(t) }
      if (dur !== undefined) out.dur = fromTenths(dur)
      return out
    })
    const incap = splitList(f[11]).map((entry) => {
      const [start, end] = entry.split('-')
      return end === '' ? { start: fromTenths(start) } : { start: fromTenths(start), end: fromTenths(end) }
    })
    const tags: MatchRecord['tags'] = {}
    for (const entry of splitList(f[10])) {
      // Tag value is always one char (y, n, or a level digit); the rest is the tag code.
      const def = tagByCode.get(entry.slice(0, -1))
      if (!def) throw new Error(`bad tag ${entry}`)
      const value = entry.slice(-1)
      tags[def.id] = def.kind === 'bool' ? value === 'y' : Number(value)
    }
    const record: MatchRecord = {
      header: {
        eventKey: decodeURIComponent(f[2]),
        matchNumber: Number(f[3]),
        teamNumber: Number(f[4]),
        station,
        scoutName: decodeURIComponent(f[6]),
        practice: f[7] === '1',
      },
      log,
      incap,
      noShow: f[8] === '1',
      endgame: season.endgame.find((o) => o.code === f[9])?.id,
      tags,
      notes: decodeURIComponent(f[13]),
    }
    for (const part of splitList((f[14] ?? '').replaceAll(';', ','))) {
      const [key, value = ''] = part.split('=')
      if (key === 's') record.start = decodeURIComponent(value)
      else if (key === 'p') record.preload = value === '1'
      else if (key === 'r') record.review = true
      else if (key === 'm') record.mistake = decodeURIComponent(value)
    }
    return { ok: true, record }
  } catch (err) {
    return { ok: false, error: `Damaged QR data (${(err as Error).message})` }
  }
}

const splitList = (s: string) => (s === '' ? [] : s.split(','))

/** CRC32 (IEEE) as 8 hex chars, to spot a wrong or mixed-up frame. */
export function crc32(text: string): string {
  let crc = 0xffffffff
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0')
}

/** Splits a payload into QR frames: "S6083:<crc>:<index>:<total>:<chunk>". */
export function toFrames(payload: string, maxChunk = 300): string[] {
  const crc = crc32(payload)
  const total = Math.max(1, Math.ceil(payload.length / maxChunk))
  return Array.from({ length: total }, (_, i) =>
    [FRAME_PREFIX, crc, i, total, payload.slice(i * maxChunk, (i + 1) * maxChunk)].join(':'),
  )
}

export type AssembleResult =
  | { status: 'partial'; have: number; total: number }
  | { status: 'complete'; payload: string }
  | { status: 'error'; error: string }

/** Collects scanned frames (any order, repeats fine) until a whole payload is rebuilt. */
export class FrameAssembler {
  private crc = ''
  private total = 0
  private chunks = new Map<number, string>()

  add(frame: string): AssembleResult {
    const parts = frame.split(':')
    if (parts.length < 5 || parts[0] !== FRAME_PREFIX) return { status: 'error', error: 'Not a scouting QR code' }
    const [, crc, indexText, totalText] = parts
    const chunk = parts.slice(4).join(':')
    const index = Number(indexText)
    const total = Number(totalText)
    if (!Number.isInteger(index) || !Number.isInteger(total) || index < 0 || index >= total) {
      return { status: 'error', error: 'Bad frame numbers' }
    }
    if (crc !== this.crc || total !== this.total) this.reset(crc, total)
    this.chunks.set(index, chunk)
    if (this.chunks.size < this.total) return { status: 'partial', have: this.chunks.size, total: this.total }
    const payload = Array.from({ length: this.total }, (_, i) => this.chunks.get(i)).join('')
    this.reset('', 0)
    if (crc32(payload) !== crc) return { status: 'error', error: 'Checksum failed, scan again' }
    return { status: 'complete', payload }
  }

  private reset(crc: string, total: number) {
    this.crc = crc
    this.total = total
    this.chunks = new Map()
  }
}
