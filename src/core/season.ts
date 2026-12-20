// Core: season config types and validation. Everything game-specific (phases, buttons,
// endgame, tags, points, TBA checks) is described by one Season object per game.

/** A part of the match, e.g. auto / teleop / endgame. */
export interface PhaseDef {
  id: string
  label: string
  /** Nominal length in seconds, used for the on-screen timer only. */
  durationSec: number
}

/** A button the scout taps (count) or holds (duration). */
export interface ActionDef {
  id: string
  /** Short QR code, 1-2 letters/digits, unique among actions. */
  code: string
  label: string
  kind: 'tap' | 'hold'
  /** Phases where this button is shown. */
  phases: string[]
  /** Points per tap (or per second for holds) in each phase; used for predictions. */
  points?: Partial<Record<string, number>>
  /** Still recorded when the robot is a no-show (e.g. human-player scoring). */
  noShowOk?: boolean
}

/** One choice of the endgame question, e.g. "Deep climb". */
export interface EndgameOption {
  id: string
  code: string
  label: string
  points: number
}

/** Post-match tag the scout gives their robot: yes/no, or a level 1-4. */
export interface TagDef {
  id: string
  code: string
  label: string
  kind: 'bool' | 'level'
  /** Scouts must answer this before making the QR (only meaningful for 'level' tags). */
  required?: boolean
  /** Heading the tag is grouped under, e.g. "Driving", "Broken". Defaults to "Other". */
  category?: string
  /** Shown in blue as "watch for this". */
  highlight?: boolean
}

/** A starting box drawn over the field, in % of the field drawing (x, y = top-left). */
export interface StartPosition {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
}

/** Optional pre-match step: where the robot starts and whether it holds a game piece. */
export interface StartConfig {
  positions: StartPosition[]
  preload: boolean
  /** Field picture under the boxes (path in public/), or a plain drawn field if left out. */
  image?: string
}

/** A bonus ranking point: the alliance's summed metric reaching the threshold earns rp. */
export interface RankingBonus {
  id: string
  label: string
  /** Team metric key from the stats (e.g. "points.total", "score_high.total"), summed over the alliance. */
  metric: string
  threshold: number
  rp: number
}

/** Ranking points for a win / tie, plus bonus RPs, for predicted rankings. */
export interface RankingConfig {
  win: number
  tie: number
  bonus: RankingBonus[]
}

/** Compares the alliance sum of scout counts to one TBA score breakdown key. */
export interface TbaCheck {
  id: string
  label: string
  /** Key inside TBA's per-alliance score_breakdown object. */
  tbaKey: string
  /** Which action counts to add up (optionally only in one phase). */
  sum: { action: string; phase?: string }[]
}

/** One question on the pit scouting form (asked at the team's pit, once per event). */
export interface PitQuestion {
  id: string
  label: string
  /** choice = pick one of `options`; number = typed number (with optional `unit`); yesno; text = short answer. */
  kind: 'choice' | 'number' | 'yesno' | 'text'
  options?: string[]
  unit?: string
  /** Heading the question is grouped under on the form and the Team page. */
  category?: string
}

export interface Season {
  year: number
  name: string
  phases: PhaseDef[]
  actions: ActionDef[]
  endgame: EndgameOption[]
  tags: TagDef[]
  tbaChecks: TbaCheck[]
  /** Starting pick-list weights: metric key (e.g. "points.teleop", "tag.driver_skill") -> weight. */
  pickWeights: Record<string, number>
  start?: StartConfig
  ranking?: RankingConfig
  /** Pit scouting questions; the Pit page is hidden when there are none. */
  pit?: PitQuestion[]
}

export type SeasonResult = { ok: true; season: Season } | { ok: false; errors: string[] }

const CODE_PATTERN = /^[A-Za-z0-9]{1,2}$/

/** Checks a season config and returns every problem found, not just the first. */
export function validateSeason(season: Season): SeasonResult {
  const errors: string[] = []
  const phaseIds = new Set(season.phases.map((p) => p.id))
  const actionIds = new Set(season.actions.map((a) => a.id))

  if (season.phases.length === 0) errors.push('Season needs at least one phase')

  checkUnique('phase', season.phases.map((p) => p.id), 'id', errors)
  for (const [group, items] of [
    ['action', season.actions],
    ['endgame option', season.endgame],
    ['tag', season.tags],
  ] as const) {
    checkUnique(group, items.map((i) => i.id), 'id', errors)
    checkUnique(group, items.map((i) => i.code), 'code', errors)
    for (const item of items) {
      if (!CODE_PATTERN.test(item.code)) {
        errors.push(`${group} "${item.id}" has invalid code "${item.code}" (use 1-2 letters or digits)`)
      }
    }
  }

  for (const action of season.actions) {
    for (const phase of action.phases) {
      if (!phaseIds.has(phase)) errors.push(`Action "${action.id}" uses unknown phase "${phase}"`)
    }
    for (const phase of Object.keys(action.points ?? {})) {
      if (!phaseIds.has(phase)) errors.push(`Action "${action.id}" has points for unknown phase "${phase}"`)
    }
  }

  for (const check of season.tbaChecks) {
    for (const part of check.sum) {
      if (!actionIds.has(part.action)) errors.push(`TBA check "${check.id}" sums unknown action "${part.action}"`)
      if (part.phase && !phaseIds.has(part.phase)) {
        errors.push(`TBA check "${check.id}" uses unknown phase "${part.phase}"`)
      }
    }
  }

  // Metric keys the stats produce (see stats.ts statColumns) plus tags.
  const metricKeys = new Set([
    'points.total',
    'incap.sec',
    ...season.phases.map((p) => `points.${p.id}`),
    ...season.actions.map((a) => (a.kind === 'hold' ? `${a.id}.sec` : `${a.id}.total`)),
    ...season.tags.map((t) => `tag.${t.id}`),
  ])
  for (const key of Object.keys(season.pickWeights)) {
    if (!metricKeys.has(key)) errors.push(`Pick-list weight uses unknown metric "${key}"`)
  }
  for (const bonus of season.ranking?.bonus ?? []) {
    if (!metricKeys.has(bonus.metric)) errors.push(`Ranking bonus "${bonus.id}" uses unknown metric "${bonus.metric}"`)
  }
  if (season.pit) {
    checkUnique('pit question', season.pit.map((q) => q.id), 'id', errors)
    for (const q of season.pit) if (q.kind === 'choice' && !q.options?.length) errors.push(`Pit question "${q.id}" needs options`)
  }
  if (season.start) checkUnique('start position', season.start.positions.map((p) => p.id), 'id', errors)

  return errors.length === 0 ? { ok: true, season } : { ok: false, errors }
}

function checkUnique(group: string, values: string[], field: string, errors: string[]) {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value)) errors.push(`Duplicate ${field} "${value}" in ${group}s`)
    seen.add(value)
  }
}
