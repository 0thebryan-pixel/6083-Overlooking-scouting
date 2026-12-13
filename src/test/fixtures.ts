// Tests: small builders for match records used across hub page tests.
import type { LoggedAction, MatchRecord, Station } from '../core/match'

export function makeRecord(team: number, match: number, highs: number, station: Station = 'red1', over: Partial<MatchRecord> = {}): MatchRecord {
  return {
    header: { eventKey: '2027demo', matchNumber: match, teamNumber: team, station, scoutName: 'A', practice: false },
    log: Array.from({ length: highs }, (_, i): LoggedAction => ({ action: 'score_high', phase: 'teleop', t: 20 + i })),
    incap: [],
    noShow: false,
    endgame: 'park',
    tags: {},
    notes: '',
    ...over,
  }
}
