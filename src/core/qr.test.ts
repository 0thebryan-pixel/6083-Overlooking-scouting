// Tests: QR payload codec (record <-> compact text) and multi-frame splitting/assembly.
import { describe, expect, it } from 'vitest'
import { decodeRecord, encodeRecord, FrameAssembler, toFrames } from './qr'
import type { MatchRecord } from './match'
import { demoSeason } from '../seasons/demo'

const record: MatchRecord = {
  header: { eventKey: '2027twtp', matchNumber: 42, teamNumber: 6083, station: 'blue2', scoutName: '王小明 | Amy', practice: false },
  log: [
    { action: 'leave', phase: 'auto', t: 0.8 },
    { action: 'score_high', phase: 'auto', t: 4.1 },
    { action: 'defense', phase: 'teleop', t: 40, dur: 12.5 },
    { action: 'score_low', phase: 'endgame', t: 140.3 },
  ],
  incap: [{ start: 70, end: 75.5 }],
  noShow: false,
  endgame: 'climb',
  tags: { driver_skill: 3, tippy: true, fouls: false },
  notes: 'Fast, 100% accurate; drops at, | pipes',
}

describe('encodeRecord / decodeRecord', () => {
  it('round-trips a full record exactly', () => {
    expect(decodeRecord(encodeRecord(record, demoSeason), demoSeason)).toEqual({ ok: true, record })
  })

  it('round-trips a no-show with nothing logged', () => {
    const empty: MatchRecord = { ...record, log: [], incap: [], noShow: true, endgame: undefined, tags: {}, notes: '' }
    expect(decodeRecord(encodeRecord(empty, demoSeason), demoSeason)).toEqual({ ok: true, record: empty })
  })

  it('round-trips start position, preload, review flag and mistake note', () => {
    const extra: MatchRecord = { ...record, start: 'p3', preload: true, review: true, mistake: 'Tapped high, meant low; | pipes too' }
    expect(decodeRecord(encodeRecord(extra, demoSeason), demoSeason)).toEqual({ ok: true, record: extra })
  })

  it('encodes a record without extras exactly as before (old QR codes still match)', () => {
    expect(encodeRecord(record, demoSeason)).toBe(encodeRecord({ ...record, review: false, mistake: '' }, demoSeason))
  })

  it('is much shorter than JSON', () => {
    expect(encodeRecord(record, demoSeason).length).toBeLessThan(JSON.stringify(record).length / 1.5)
  })

  it('rejects a payload made with a different season', () => {
    const other = { ...demoSeason, year: 2027 }
    const result = decodeRecord(encodeRecord(record, other), demoSeason)
    expect(result.ok).toBe(false)
  })

  it('rejects garbage', () => {
    expect(decodeRecord('hello', demoSeason).ok).toBe(false)
  })
})

describe('toFrames / FrameAssembler', () => {
  const payload = 'x'.repeat(50) + encodeRecord(record, demoSeason).repeat(8)

  it('uses one frame for a short payload', () => {
    expect(toFrames('short', 300)).toHaveLength(1)
  })

  it('reassembles frames received in any order, with repeats', () => {
    const frames = toFrames(payload, 120)
    expect(frames.length).toBeGreaterThan(2)
    const asm = new FrameAssembler()
    const shuffled = [...frames].reverse()
    let last = asm.add(shuffled[0])
    last = asm.add(shuffled[0])
    expect(last).toMatchObject({ status: 'partial', have: 1, total: frames.length })
    for (const f of shuffled.slice(1)) last = asm.add(f)
    expect(last).toEqual({ status: 'complete', payload })
  })

  it('rejects a frame that is not ours', () => {
    expect(new FrameAssembler().add('https://example.com')).toMatchObject({ status: 'error' })
  })

  it('starts over when frames from a different record arrive', () => {
    const a = toFrames(payload, 120)
    const b = toFrames(payload + 'zz', 120)
    const asm = new FrameAssembler()
    asm.add(a[0])
    const r = asm.add(b[1])
    expect(r).toMatchObject({ status: 'partial', have: 1, total: b.length })
  })

  it('detects a corrupted frame body by checksum', () => {
    const frames = toFrames(payload, 120)
    const asm = new FrameAssembler()
    frames.slice(0, -1).forEach((f) => asm.add(f))
    const lastFrame = frames[frames.length - 1]
    const broken = lastFrame.slice(0, -1) + (lastFrame.endsWith('a') ? 'b' : 'a')
    expect(asm.add(broken)).toMatchObject({ status: 'error' })
  })
})
