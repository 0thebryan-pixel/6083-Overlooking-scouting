// Tests: the hub scan pipeline, from raw scanned text to a stored record and a message.
import { describe, expect, it } from 'vitest'
import { ScanPipeline } from './scan'
import { encodeRecord, toFrames } from './qr'
import type { MatchRecord } from './match'
import { demoSeason } from '../seasons/demo'

const record: MatchRecord = {
  header: { eventKey: '2027demo', matchNumber: 5, teamNumber: 1678, station: 'blue3', scoutName: 'Amy', practice: false },
  log: Array.from({ length: 60 }, (_, i) => ({ action: 'score_high', phase: 'teleop', t: 20 + i })),
  incap: [],
  noShow: false,
  endgame: 'climb',
  tags: { driver_skill: 4 },
  notes: 'many cycles',
}

describe('ScanPipeline', () => {
  it('reports progress on partial frames and stores the record when complete', () => {
    const frames = toFrames(encodeRecord(record, demoSeason), 40)
    expect(frames.length).toBeGreaterThan(1)
    const pipe = new ScanPipeline(demoSeason, [])
    const first = pipe.scan(frames[0])
    expect(first).toMatchObject({ kind: 'progress', have: 1, total: frames.length })
    let last = first
    for (const f of frames.slice(1)) last = pipe.scan(f)
    expect(last).toMatchObject({ kind: 'saved', status: 'added', teamNumber: 1678, matchNumber: 5 })
    expect(pipe.records).toEqual([record])
  })

  it('says duplicate when the same QR is scanned twice', () => {
    const [frame] = toFrames(encodeRecord({ ...record, log: [] }, demoSeason))
    const pipe = new ScanPipeline(demoSeason, [])
    pipe.scan(frame)
    expect(pipe.scan(frame)).toMatchObject({ kind: 'saved', status: 'duplicate' })
  })

  it('says duplicate on the first frame of a multi-code QR that was already saved', () => {
    const frames = toFrames(encodeRecord(record, demoSeason), 40)
    const pipe = new ScanPipeline(demoSeason, [])
    for (const f of frames) pipe.scan(f)
    expect(pipe.scan(frames[1])).toMatchObject({ kind: 'saved', status: 'duplicate', teamNumber: 1678 })
  })

  it('knows records loaded at start, so rescanning them says duplicate right away', () => {
    const frames = toFrames(encodeRecord(record, demoSeason), 40)
    const pipe = new ScanPipeline(demoSeason, [record])
    expect(pipe.scan(frames[0])).toMatchObject({ kind: 'saved', status: 'duplicate', matchNumber: 5 })
  })

  it('reports errors for non-scouting codes', () => {
    expect(new ScanPipeline(demoSeason, []).scan('hello')).toMatchObject({ kind: 'error' })
  })
})
