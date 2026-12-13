// Tests: the assignment QR a scout scans once, and picking their next match from it.
import { describe, expect, it } from 'vitest'
import { decodeAssignments, encodeAssignments, nextAssignment, type ScoutAssignments } from './assignments'

const mine: ScoutAssignments = {
  eventKey: '2027twtp',
  scoutName: '王小明',
  matches: [
    { matchNumber: 3, station: 'red2', teamNumber: 6083 },
    { matchNumber: 4, station: 'blue1', teamNumber: 254 },
    { matchNumber: 9, station: 'blue3', teamNumber: 1678 },
  ],
}

describe('assignment QR', () => {
  it('round-trips', () => {
    expect(decodeAssignments(encodeAssignments(mine))).toEqual({ ok: true, value: mine })
  })

  it('rejects a match-record QR or garbage', () => {
    expect(decodeAssignments('nonsense').ok).toBe(false)
  })
})

describe('nextAssignment', () => {
  it('gives the first assigned match at or after the given match number', () => {
    expect(nextAssignment(mine, 1)?.matchNumber).toBe(3)
    expect(nextAssignment(mine, 4)?.matchNumber).toBe(4)
    expect(nextAssignment(mine, 5)?.matchNumber).toBe(9)
  })

  it('returns undefined after the last assigned match', () => {
    expect(nextAssignment(mine, 10)).toBeUndefined()
  })
})
