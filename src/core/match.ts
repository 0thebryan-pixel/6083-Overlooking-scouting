// Core: the match action log. A pure reducer turns scout taps into a timestamped log
// (with undo/redo, incap lock, hold durations, phases), and summarize() derives counts and points.
import type { Season } from './season'

export type Station = 'red1' | 'red2' | 'red3' | 'blue1' | 'blue2' | 'blue3'
export const STATIONS: Station[] = ['red1', 'red2', 'red3', 'blue1', 'blue2', 'blue3']

export interface MatchHeader {
  eventKey: string
  matchNumber: number
  teamNumber: number
  station: Station
  scoutName: string
  /** Practice match, replay, or override entry: kept apart from real stats by default. */
  practice: boolean
}

/** One logged action. t = seconds since match start; dur = seconds held (hold actions only). */
export interface LoggedAction {
  action: string
  phase: string
  t: number
  dur?: number
}

export interface MatchState {
  header: MatchHeader
  phase: string
  log: LoggedAction[]
  /** Earlier versions of the log, for undo. One step per tap, hold, or typed count. */
  past: LoggedAction[][]
  /** Undone versions of the log, for redo. */
  future: LoggedAction[][]
  incap: { start: number; end?: number }[]
  holding?: { action: string; t: number }
  noShow: boolean
  endgame?: string
  tags: Record<string, boolean | number>
  notes: string
  /** Start position id from the season's start config, and whether the robot held a preload. */
  start?: string
  preload?: boolean
  /** Scout asks strategists to look at this team in this match again. */
  review?: boolean
  /** Scout's own note that they made a mistake while recording. */
  mistake?: string
}

export type MatchEvent =
  | { type: 'tap'; action: string; t: number }
  | { type: 'holdStart'; action: string; t: number }
  | { type: 'holdEnd'; t: number }
  | { type: 'holdCancel' }
  | { type: 'setCount'; action: string; count: number; t: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'incap'; t: number }
  | { type: 'nextPhase' }
  | { type: 'prevPhase' }
  | { type: 'setNoShow'; noShow: boolean }
  | { type: 'setEndgame'; option: string }
  | { type: 'setTag'; tag: string; value: boolean | number }
  | { type: 'setNotes'; notes: string }
  /** Corrects match info (match/team/station/practice) after the fact; not part of undo. */
  | { type: 'setHeader'; header: MatchHeader }
  | { type: 'setStart'; start?: string; preload?: boolean }
  | { type: 'setReview'; review: boolean }
  | { type: 'setMistake'; mistake: string }

export function initialMatch(header: MatchHeader, season: Season): MatchState {
  return { header, phase: season.phases[0].id, log: [], past: [], future: [], incap: [], noShow: false, tags: {}, notes: '' }
}

export const isIncap = (s: MatchState) => s.incap.length > 0 && s.incap[s.incap.length - 1].end === undefined

/** Can this action button be pressed right now? */
export function canPress(s: MatchState, action: string, season: Season): boolean {
  const def = season.actions.find((a) => a.id === action)
  return !!def && def.phases.includes(s.phase) && !isIncap(s) && (!s.noShow || !!def.noShowOk) && !s.holding
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** How many steps undo can go back. Each step stores a whole log copy, so an unlimited stack
 *  would make a busy match megabytes to save on every tap. */
export const UNDO_LIMIT = 50

/** A new log version: the old one goes on the undo stack and redo is cleared. */
const withLog = (s: MatchState, log: LoggedAction[]): MatchState => ({ ...s, log, past: [...s.past, s.log].slice(-UNDO_LIMIT), future: [] })

export function matchReducer(s: MatchState, e: MatchEvent, season: Season): MatchState {
  switch (e.type) {
    case 'tap':
      if (!canPress(s, e.action, season)) return s
      return withLog(s, [...s.log, { action: e.action, phase: s.phase, t: round1(e.t) }])
    case 'holdStart':
      if (!canPress(s, e.action, season)) return s
      return { ...s, holding: { action: e.action, t: round1(e.t) } }
    case 'holdEnd': {
      if (!s.holding) return s
      const entry = { action: s.holding.action, phase: s.phase, t: s.holding.t, dur: round1(e.t - s.holding.t) }
      return { ...withLog(s, [...s.log, entry]), holding: undefined }
    }
    case 'holdCancel':
      return s.holding ? { ...s, holding: undefined } : s
    case 'setCount': {
      // Typed count for a tap button in the current phase: add entries at time t, or drop the latest ones.
      const def = season.actions.find((a) => a.id === e.action)
      if (!def || def.kind !== 'tap' || !def.phases.includes(s.phase) || e.count < 0) return s
      const current = s.log.filter((a) => a.action === e.action && a.phase === s.phase).length
      if (e.count > current) {
        const added = Array.from({ length: e.count - current }, () => ({ action: e.action, phase: s.phase, t: round1(e.t) }))
        return withLog(s, [...s.log, ...added])
      }
      let toRemove = current - e.count
      const log = [...s.log]
      for (let i = log.length - 1; i >= 0 && toRemove > 0; i--) {
        if (log[i].action === e.action && log[i].phase === s.phase) {
          log.splice(i, 1)
          toRemove--
        }
      }
      return withLog(s, log)
    }
    case 'undo':
      if (s.past.length === 0) return s
      return { ...s, log: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [...s.future, s.log] }
    case 'redo':
      if (s.future.length === 0) return s
      return { ...s, log: s.future[s.future.length - 1], future: s.future.slice(0, -1), past: [...s.past, s.log] }
    case 'incap': {
      if (isIncap(s)) {
        const last = s.incap[s.incap.length - 1]
        return { ...s, incap: [...s.incap.slice(0, -1), { start: last.start, end: round1(e.t) }] }
      }
      // Starting incap also ends any hold that was running.
      const ended = s.holding ? matchReducer(s, { type: 'holdEnd', t: e.t }, season) : s
      return { ...ended, incap: [...ended.incap, { start: round1(e.t) }] }
    }
    case 'nextPhase': {
      const i = season.phases.findIndex((p) => p.id === s.phase)
      if (i >= season.phases.length - 1 || s.holding) return s
      return { ...s, phase: season.phases[i + 1].id }
    }
    case 'prevPhase': {
      const i = season.phases.findIndex((p) => p.id === s.phase)
      if (i <= 0 || s.log.some((a) => a.phase === s.phase) || s.holding) return s
      return { ...s, phase: season.phases[i - 1].id }
    }
    case 'setNoShow':
      return { ...s, noShow: e.noShow }
    case 'setEndgame':
      return { ...s, endgame: e.option }
    case 'setTag':
      return { ...s, tags: { ...s.tags, [e.tag]: e.value } }
    case 'setNotes':
      return { ...s, notes: e.notes }
    case 'setHeader':
      return { ...s, header: e.header }
    case 'setStart':
      return { ...s, start: e.start, preload: e.preload }
    case 'setReview':
      return { ...s, review: e.review }
    case 'setMistake':
      return { ...s, mistake: e.mistake }
  }
}

/** Finish-screen fields the scout still has to fill in: 'endgame' and/or required tag ids. */
export function missingRequired(s: MatchState, season: Season): string[] {
  if (s.noShow) return []
  const missing: string[] = []
  if (season.endgame.length > 0 && !s.endgame) missing.push('endgame')
  for (const tag of season.tags) if (tag.required && s.tags[tag.id] === undefined) missing.push(tag.id)
  return missing
}

/** Flat metric map, e.g. "score_high.auto", "score_high.total", "defense.sec", "points.total". */
export type Metrics = Record<string, number>

/** The part of a match needed for stats: the log, incap, endgame (works for decoded QR records too). */
export type Summarizable = Pick<MatchState, 'log' | 'incap' | 'endgame'>

export function summarize(record: Summarizable, season: Season): Metrics {
  const m: Metrics = {}
  for (const p of season.phases) m[`points.${p.id}`] = 0
  for (const a of season.actions) {
    m[`${a.id}.total`] = 0
    for (const p of a.phases) m[`${a.id}.${p}`] = 0
    if (a.kind === 'hold') m[`${a.id}.sec`] = 0
  }
  for (const entry of record.log) {
    const def = season.actions.find((a) => a.id === entry.action)
    if (!def) continue
    m[`${def.id}.total`] += 1
    m[`${def.id}.${entry.phase}`] = (m[`${def.id}.${entry.phase}`] ?? 0) + 1
    if (def.kind === 'hold') m[`${def.id}.sec`] = round1(m[`${def.id}.sec`] + (entry.dur ?? 0))
    const perUnit = def.points?.[entry.phase] ?? 0
    const units = def.kind === 'hold' ? (entry.dur ?? 0) : 1
    m[`points.${entry.phase}`] += perUnit * units
  }
  m['incap.sec'] = round1(record.incap.reduce((sum, i) => sum + ((i.end ?? i.start) - i.start), 0))
  const endgame = season.endgame.find((o) => o.id === record.endgame)
  const lastPhase = season.phases[season.phases.length - 1].id
  m[`points.${lastPhase}`] += endgame?.points ?? 0
  m['points.total'] = season.phases.reduce((sum, p) => sum + m[`points.${p.id}`], 0)
  return m
}

/** What gets sent to the hub: the finished match without UI-only state. */
export type MatchRecord = Omit<MatchState, 'phase' | 'past' | 'future' | 'holding'> & {
  /** Set on the hub to leave this record out of stats and checks (e.g. a conflicting entry). */
  disabled?: boolean
}

/** The data that goes into the QR. A no-show keeps only notes and actions the season marks
 *  noShowOk (human player); the rest stays in the phone's state so unticking brings it back. */
export function toRecord(s: MatchState, season: Season): MatchRecord {
  const { header, log, incap, noShow, endgame, tags, notes } = s
  const extras: Partial<MatchRecord> = {}
  if (!noShow && s.start !== undefined) extras.start = s.start
  if (!noShow && s.preload !== undefined) extras.preload = s.preload
  if (s.review) extras.review = true
  if (s.mistake) extras.mistake = s.mistake
  if (!noShow) return { header, log, incap, noShow, endgame, tags, notes, ...extras }
  const keep = new Set(season.actions.filter((a) => a.noShowOk).map((a) => a.id))
  return { header, log: log.filter((a) => keep.has(a.action)), incap: [], noShow, endgame: undefined, tags: {}, notes, ...extras }
}
