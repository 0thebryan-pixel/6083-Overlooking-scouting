// Core: hub scan pipeline. Feeds scanned text into the frame assembler, decodes the finished
// payload, and adds it to the record list. Returns one message the hub screen can show.
import { addRecord, type AddStatus } from './records'
import type { MatchRecord } from './match'
import { decodeRecord, FrameAssembler } from './qr'
import type { Season } from './season'

export type ScanResult =
  | { kind: 'progress'; have: number; total: number }
  | { kind: 'saved'; status: AddStatus; teamNumber: number; matchNumber: number; scoutName: string }
  | { kind: 'error'; error: string }

export class ScanPipeline {
  private assembler = new FrameAssembler()
  records: MatchRecord[]
  private readonly season: Season

  constructor(season: Season, records: MatchRecord[]) {
    this.season = season
    this.records = records
  }

  scan(text: string): ScanResult {
    const frame = this.assembler.add(text.trim())
    if (frame.status === 'error') return { kind: 'error', error: frame.error }
    if (frame.status === 'partial') return { kind: 'progress', have: frame.have, total: frame.total }
    const decoded = decodeRecord(frame.payload, this.season)
    if (!decoded.ok) return { kind: 'error', error: decoded.error }
    const { records, status } = addRecord(this.records, decoded.record)
    this.records = records
    const h = decoded.record.header
    return { kind: 'saved', status, teamNumber: h.teamNumber, matchNumber: h.matchNumber, scoutName: h.scoutName }
  }
}
