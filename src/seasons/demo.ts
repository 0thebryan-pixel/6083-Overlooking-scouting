// Season config: a made-up "demo" game used for tests and scout practice before the 2027 kickoff.
// Tags are grouped by category; start positions and ranking rules are placeholders too.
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
    { id: 'driver_skill', code: 'S', label: 'Driver skill', kind: 'level', required: true, category: 'Driving' },
    { id: 'fouls', code: 'O', label: 'Drew fouls', kind: 'bool', category: 'Driving' },
    { id: 'defense_quality', code: 'Q', label: 'Defense quality', kind: 'level', required: true, category: 'Defense' },
    // "Broken" exists in every game; the partner check page lists these per match.
    { id: 'died', code: 'Z', label: 'Died on field', kind: 'bool', category: 'Broken', highlight: true },
    { id: 'broken_intake', code: 'B', label: 'Broken intake', kind: 'bool', category: 'Broken' },
    { id: 'dead_battery', code: 'E', label: 'Dead battery', kind: 'bool', category: 'Broken' },
    { id: 'tippy', code: 'T', label: 'Tippy / fell over', kind: 'bool', category: 'Broken', highlight: true },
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
  // Five start boxes along the alliance wall (left side of the drawn field), numbered bottom to top.
  start: {
    preload: true,
    positions: [5, 4, 3, 2, 1].map((n, i) => ({ id: `p${n}`, label: String(n), x: 30, y: 4 + i * 18.6, w: 14, h: 17 })),
  },
  // Placeholder RP rules until kickoff: 3 for a win, 1 for a tie, 1 bonus for 100+ alliance points.
  ranking: {
    win: 3,
    tie: 1,
    bonus: [{ id: 'big_score', label: '100+ points', metric: 'points.total', threshold: 100, rp: 1 }],
  },
  // Pit scouting form (placeholder questions until kickoff; edit freely, ids must stay unique).
  pit: [
    { id: 'drivetrain', label: 'Drivetrain', kind: 'choice', options: ['Swerve', 'Tank', 'Mecanum', 'Other'], category: 'Robot' },
    { id: 'weight', label: 'Weight', kind: 'number', unit: 'lb', category: 'Robot' },
    { id: 'motors', label: 'Drive motors', kind: 'text', category: 'Robot' },
    { id: 'score_high', label: 'Can score high', kind: 'yesno', category: 'Abilities' },
    { id: 'score_low', label: 'Can score low', kind: 'yesno', category: 'Abilities' },
    { id: 'climb', label: 'Endgame', kind: 'choice', options: ['None', 'Park', 'Climb'], category: 'Abilities' },
    { id: 'auto_paths', label: 'Auto routines', kind: 'number', category: 'Auto' },
    { id: 'auto_best', label: 'Best auto', kind: 'text', category: 'Auto' },
    { id: 'language', label: 'Code language', kind: 'choice', options: ['Java', 'C++', 'Python', 'LabVIEW', 'Other'], category: 'Team' },
  ],
}
