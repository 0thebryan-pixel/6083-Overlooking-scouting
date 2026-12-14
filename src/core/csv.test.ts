// Tests: CSV backup of match records (readable columns + a lossless payload column).
import { describe, expect, it } from 'vitest'
import { notesFromCsv, notesToCsv, parseCsv, recordsFromCsv, recordsToCsv, statsToCsv, toCsvLine } from './csv'
import { teamStats } from './stats'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'

const tricky = makeRecord(6083, 3, 2, 'blue2', { notes: 'fast, "smooth"\nsecond line', tags: { driver_skill: 4 } })

describe('CSV lines', () => {
  it('quotes fields with commas, quotes or newlines', () => {
    expect(toCsvLine(['a', 'b,c', 'say "hi"', 'x\ny', 3])).toBe('a,"b,c","say ""hi""","x\ny",3')
  })
  it('parses quoted fields back', () => {
    expect(parseCsv('a,"b,c","say ""hi"""\r\n"x\ny",2\n')).toEqual([
      ['a', 'b,c', 'say "hi"'],
      ['x\ny', '2'],
    ])
  })
})

describe('recordsToCsv / recordsFromCsv', () => {
  it('keeps the disabled flag through a backup and restore', () => {
    const records = [{ ...makeRecord(254, 1, 3), disabled: true }, makeRecord(1678, 1, 2, 'red2')]
    expect(recordsFromCsv(recordsToCsv(records, demoSeason), demoSeason)).toEqual({ ok: true, records, skipped: 0 })
  })

  it('round-trips records exactly', () => {
    const records = [makeRecord(254, 1, 3), tricky]
    expect(recordsFromCsv(recordsToCsv(records, demoSeason), demoSeason)).toEqual({ ok: true, records, skipped: 0 })
  })

  it('has readable columns from the season config', () => {
    const header = parseCsv(recordsToCsv([tricky], demoSeason))[0]
    expect(header.slice(0, 7)).toEqual(['event', 'match', 'team', 'station', 'scout', 'practice', 'noShow'])
    expect(header).toContain('score_high.total')
    expect(header).toContain('endgame')
    expect(header[header.length - 1]).toBe('payload')
  })

  it('round-trips start position, preload, review and mistake, with readable columns', () => {
    const r = { ...makeRecord(254, 1, 3), start: '@18,47', preload: true, review: true, mistake: 'missed 2, high' }
    const csv = recordsToCsv([r], demoSeason)
    const [header, row] = parseCsv(csv)
    expect(row[header.indexOf('start')]).toBe('@18,47')
    expect(row[header.indexOf('mistake')]).toBe('missed 2, high')
    expect(recordsFromCsv(csv, demoSeason)).toEqual({ ok: true, records: [r], skipped: 0 })
  })

  it('rejects a CSV without the payload column', () => {
    expect(recordsFromCsv('a,b\n1,2\n', demoSeason).ok).toBe(false)
  })

  it('skips damaged rows and reports how many', () => {
    const csv = recordsToCsv([makeRecord(1, 1, 1)], demoSeason) + toCsvLine(['x', '', '', '', '', '', '', 'garbage']) + '\n'
    const r = recordsFromCsv(csv, demoSeason)
    expect(r).toMatchObject({ ok: true, skipped: 1 })
  })
})

describe('team notes CSV', () => {
  it('round-trips hub notes, commas and new lines included', () => {
    const notes = { 254: 'fast, "good" driver', 1678: 'line one\nline two' }
    expect(notesFromCsv(notesToCsv(notes))).toEqual(notes)
  })

  it('is told apart from a records backup', () => {
    expect(notesFromCsv(recordsToCsv([makeRecord(254, 1, 3)], demoSeason))).toBeUndefined()
  })
})

describe('statsToCsv', () => {
  it('writes one row per team with avg/median/max columns', () => {
    const rows = parseCsv(statsToCsv(teamStats([makeRecord(254, 1, 3)], demoSeason), demoSeason))
    expect(rows[0].slice(0, 5)).toEqual(['team', 'matches', 'noShows', 'points.total.avg', 'points.total.median'])
    expect(rows[1][0]).toBe('254')
  })
})
