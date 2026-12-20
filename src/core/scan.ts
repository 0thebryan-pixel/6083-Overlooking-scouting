// Core: hub scan pipeline. Feeds scanned text into the frame assembler, decodes the finished
// payload, and adds it to the record list. Codes it already saved are recognised from their
// first frame, so rescanning a multi-code QR says "already scanned" straight away. Pit scouting codes
// go to their own list (one per team). Returns one message the hub screen can show.
import { addRecord, type AddStatus } from './records'
import type { MatchRecord } from './match'
import { crc32, decodeRecord, encodeRecord, FrameAssembler } from './qr'
import { addPit, decodePit, isPitPayload, type PitAddStatus, type PitRecord } from './pit'
import type { Season } from './season'

export type ScanResult =
  | { kind: 'progress'; have: number; total: number }
  | { kind: 'saved'; status: AddStatus; teamNumber: number; matchNumber: number; scoutName: string }
  | { kind: 'pit'; status: PitAddStatus; teamNumber: number }
  | { kind: 'error'; error: string }

export class ScanPipeline {
  private assembler = new FrameAssembler()
  records: MatchRecord[]
  private readonly season: Season
  /** Checksum of every payload already stored -> the record it holds. */
  private readonly known = new Map<string, MatchRecord>()

  pits: PitRecord[]

  constructor(season: Season, records: MatchRecord[], pits: PitRecord[] = []) {
    this.season = season
    this.records = records
    this.pits = pits
    for (const r of records) {
      try {
        this.known.set(crc32(encodeRecord(r, season)), r)
      } catch {
        // A record from another season cannot be re-encoded; it just won't be recognised early.
      }
    }
  }

  scan(text: string): ScanResult {
    const known = this.known.get(text.trim().split(':')[1] ?? '')
    if (known) return this.saved('duplicate', known)
    const frame = this.assembler.add(text.trim())
    if (frame.status === 'error') return { kind: 'error', error: frame.error }
    if (frame.status === 'partial') return { kind: 'progress', have: frame.have, total: frame.total }
    if (isPitPayload(frame.payload)) {
      const pit = decodePit(frame.payload)
      if (!pit.ok) return { kind: 'error', error: pit.error }
      const { list, status } = addPit(this.pits, pit.record)
      this.pits = list
      return { kind: 'pit', status, teamNumber: pit.record.teamNumber }
    }
    const decoded = decodeRecord(frame.payload, this.season)
    if (!decoded.ok) return { kind: 'error', error: decoded.error }
    const { records, status } = addRecord(this.records, decoded.record)
    this.records = records
    this.known.set(crc32(frame.payload), decoded.record)
    return this.saved(status, decoded.record)
  }

  private saved(status: AddStatus, record: MatchRecord): ScanResult {
    const h = record.header
    return { kind: 'saved', status, teamNumber: h.teamNumber, matchNumber: h.matchNumber, scoutName: h.scoutName }
  }
}
