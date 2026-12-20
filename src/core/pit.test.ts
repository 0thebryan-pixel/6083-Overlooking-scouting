// Tests: pit scouting records survive the QR round trip and the hub keeps the newest per team.
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { encodeRecord, toFrames } from './qr'
import { addPit, decodePit, encodePit, formatPitAnswer, isPitPayload, pitFromCsv, pitSections, pitToCsv, type PitRecord } from './pit'
import { initialMatch, toRecord } from './match'

const rec = (over: Partial<PitRecord> = {}): PitRecord => ({
  eventKey: '2027demo',
  teamNumber: 254,
  scoutName: '小明',
  answers: { drivetrain: 'Swerve', weight: 118, score_high: true, auto_best: '3 note | center' },
  notes: '換過電池, 很友善',
  photos: true,
  savedAt: '2027-03-12T02:00:00.000Z',
  ...over,
})

describe('pit records', () => {
  it('round-trips through the QR payload, Chinese text and odd characters included', () => {
    const payload = encodePit(rec())
    expect(isPitPayload(payload)).toBe(true)
    expect(decodePit(payload)).toEqual({ ok: true, record: rec() })
    expect(toFrames(payload)).toHaveLength(1)
  })

  it('tells pit codes apart from match codes', () => {
    const match = encodeRecord(toRecord(initialMatch({ eventKey: 'x', matchNumber: 1, teamNumber: 1, station: 'red1', scoutName: 'A', practice: false }, demoSeason), demoSeason), demoSeason)
    expect(isPitPayload(match)).toBe(false)
    expect(decodePit(match).ok).toBe(false)
  })

  it('keeps one record per team, newest wins', () => {
    let { list, status } = addPit([], rec())
    expect(status).toBe('added')
    ;({ list, status } = addPit(list, rec()))
    expect(status).toBe('duplicate')
    ;({ list, status } = addPit(list, rec({ notes: 'older', savedAt: '2027-03-11T00:00:00.000Z' })))
    expect(status).toBe('older')
    ;({ list, status } = addPit(list, rec({ notes: 'newer', savedAt: '2027-03-13T00:00:00.000Z' })))
    expect(status).toBe('replaced')
    expect(list).toHaveLength(1)
    expect(list[0].notes).toBe('newer')
  })

  it('formats answers and groups questions by category', () => {
    const weight = demoSeason.pit!.find((q) => q.id === 'weight')!
    const high = demoSeason.pit!.find((q) => q.id === 'score_high')!
    expect(formatPitAnswer(weight, 118, ['Yes', 'No'])).toBe('118 lb')
    expect(formatPitAnswer(high, false, ['Yes', 'No'])).toBe('No')
    expect(formatPitAnswer(high, undefined, ['Yes', 'No'])).toBe('')
    expect(pitSections(demoSeason.pit!).map((s) => s.category)).toEqual(['Robot', 'Abilities', 'Auto', 'Team'])
  })
})

describe('pit CSV backup', () => {
  it('round-trips through CSV and ignores other files', () => {
    const pits = [rec(), rec({ teamNumber: 971, answers: {}, photos: false })]
    const csv = pitToCsv(pits, demoSeason.pit!)
    expect(csv.split('\n')[0]).toContain('pitTeam,scout,event,savedAt,photos,notes,drivetrain')
    expect(pitFromCsv(csv)).toEqual([pits[0], pits[1]])
    expect(pitFromCsv('team,hubNote\n254,hi\n')).toBeUndefined()
  })
})
