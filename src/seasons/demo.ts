// Season config: a made-up "demo" game used for tests and scout practice before the 2027 kickoff.
import type { Season } from '../core/season'

export const demoSeason: Season = {
  year: 2026,
  name: 'Demo game',
  phases: [
    { id: 'auto', label: 'Auto', durationSec: 15 },
    { id: 'teleop', label: 'Teleop', durationSec: 135 },
    { id: 'endgame', label: 'Endgame', durationSec: 20 },
  ],
  actions: [
    { id: 'leave', code: 'L', label: 'Left start zone', kind: 'tap', phases: ['auto'], points: { auto: 3 } },
    { id: 'score_high', code: 'H', label: 'Score high', kind: 'tap', phases: ['auto', 'teleop', 'endgame'], points: { auto: 6, teleop: 4, endgame: 4 } },
    { id: 'score_low', code: 'W', label: 'Score low', kind: 'tap', phases: ['auto', 'teleop', 'endgame'], points: { auto: 3, teleop: 2, endgame: 2 } },
    { id: 'miss', code: 'M', label: 'Miss', kind: 'tap', phases: ['auto', 'teleop', 'endgame'] },
    { id: 'intake', code: 'I', label: 'Intake', kind: 'tap', phases: ['auto', 'teleop', 'endgame'] },
    { id: 'drop', code: 'D', label: 'Drop', kind: 'tap', phases: ['teleop', 'endgame'] },
    { id: 'defense', code: 'F', label: 'Playing defense', kind: 'hold', phases: ['teleop', 'endgame'] },
  ],
  endgame: [
    { id: 'none', code: 'N', label: 'No attempt', points: 0 },
    { id: 'park', code: 'P', label: 'Park', points: 2 },
    { id: 'climb_fail', code: 'X', label: 'Climb failed', points: 0 },
    { id: 'climb', code: 'C', label: 'Climb', points: 10 },
  ],
  tags: [
    { id: 'driver_skill', code: 'S', label: 'Driver skill', kind: 'level', required: true },
    { id: 'defense_quality', code: 'Q', label: 'Defense quality', kind: 'level', required: true },
    { id: 'tippy', code: 'T', label: 'Tippy / fell over', kind: 'bool' },
    { id: 'fouls', code: 'O', label: 'Drew fouls', kind: 'bool' },
  ],
  tbaChecks: [
    { id: 'high', label: 'High goals', tbaKey: 'highCount', sum: [{ action: 'score_high' }] },
    { id: 'low', label: 'Low goals', tbaKey: 'lowCount', sum: [{ action: 'score_low' }] },
    { id: 'auto_high', label: 'Auto high goals', tbaKey: 'autoHighCount', sum: [{ action: 'score_high', phase: 'auto' }] },
  ],
  pickWeights: {
    'points.auto': 1,
    'points.teleop': 1,
    'points.endgame': 1,
    'defense.sec': 0,
    'incap.sec': -0.5,
    'tag.driver_skill': 2,
  },
}
