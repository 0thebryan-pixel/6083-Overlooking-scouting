// Tests: hub record collection. Adding scanned records, spotting re-scans and corrections.
import { describe, expect, it } from 'vitest'
import { addRecord, findConflicts, recordKey, updateRecord } from './records'
import type { MatchRecord } from './match'

const rec = (over: Partial<MatchRecord['header']> = {}, notes = ''): MatchRecord => ({
  header: { eventKey: '2027demo', matchNumber: 3, teamNumber: 254, station: 'red1', scoutName: 'Amy', practice: false, ...over },
  log: [{ action: 'score_high', phase: 'auto', t: 2 }],
  incap: [],
  noShow: false,
  endgame: 'park',
  tags: {},
  notes,
})

describe('addRecord', () => {
  it('adds a new record', () => {
    const r = addRecord([], rec())
    expect(r.status).toBe('added')
    expect(r.records).toHaveLength(1)
  })

  it('reports a re-scan of the same QR as a duplicate and keeps one copy', () => {
    const first = addRecord([], rec())
    const again = addRecord(first.records, rec())
    expect(again.status).toBe('duplicate')
    expect(again.records).toHaveLength(1)
  })

  it('replaces the record when the same scout re-sends a changed QR for the same match and station', () => {
    const first = addRecord([], rec())
    const fixed = addRecord(first.records, rec({}, 'fixed a mistake'))
    expect(fixed.status).toBe('replaced')
    expect(fixed.records).toEqual([rec({}, 'fixed a mistake')])
  })

  it('keeps records from different scouts on the same robot', () => {
    const first = addRecord([], rec())
    const second = addRecord(first.records, rec({ scoutName: 'Ben' }))
    expect(second.status).toBe('added')
    expect(second.records).toHaveLength(2)
  })

  it('treats practice and real matches with the same number as different records', () => {
    expect(recordKey(rec().header)).not.toBe(recordKey(rec({ practice: true }).header))
  })
})

describe('findConflicts', () => {
  it('groups records where two scouts entered the same team in the same match', () => {
    const a = rec({ scoutName: 'Amy' })
    const b = rec({ scoutName: 'Ben', station: 'red2' })
    const other = rec({ teamNumber: 1678, station: 'red3', scoutName: 'Cat' })
    expect(findConflicts([a, b, other])).toEqual([[a, b]])
  })

  it('ignores disabled records and keeps practice apart', () => {
    const a = rec({ scoutName: 'Amy' })
    expect(findConflicts([a, { ...rec({ scoutName: 'Ben' }), disabled: true }])).toEqual([])
    expect(findConflicts([a, rec({ scoutName: 'Ben', practice: true })])).toEqual([])
  })
})

describe('updateRecord', () => {
  it('replaces one record by its old key', () => {
    const a = rec({ scoutName: 'Amy' })
    const b = rec({ scoutName: 'Ben', station: 'red2' })
    const fixed = { ...b, header: { ...b.header, teamNumber: 1678 } }
    expect(updateRecord([a, b], b, fixed)).toEqual([a, fixed])
  })
})
