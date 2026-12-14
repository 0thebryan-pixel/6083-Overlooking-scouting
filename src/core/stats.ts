// Core: team stats for the hub. Turns match records into per-team avg / median / max of every
// metric from summarize(), with options for "last N matches" and including practice records.
// Also gives one team's per-match series (for the Team page chart) and per-metric ranks.
import { summarize, type MatchRecord, type Metrics } from './match'
import type { Season } from './season'

export interface StatColumn {
  key: string
  label: string
  /** Seconds (hold actions, incap) rather than counts or points. */
  unit: 'count' | 'points' | 'sec'
}

/** Columns shown in the team table, in order: points, each action, incap. */
export function statColumns(season: Season): StatColumn[] {
  return [
    { key: 'points.total', label: 'Points', unit: 'points' },
    ...season.phases.map((p) => ({ key: `points.${p.id}`, label: `${p.label} pts`, unit: 'points' as const })),
    ...season.actions.map((a) =>
      a.kind === 'hold'
        ? { key: `${a.id}.sec`, label: a.label, unit: 'sec' as const }
        : { key: `${a.id}.total`, label: a.label, unit: 'count' as const },
    ),
    { key: 'incap.sec', label: 'Incap', unit: 'sec' },
  ]
}

export interface Summary3 {
  avg: number
  median: number
  max: number
  min: number
  /** Sample standard deviation (0 with fewer than 2 matches). */
  sd: number
}

export interface TeamStat {
  team: number
  /** Matches with data (no-shows not counted). */
  matches: number
  noShows: number
  metrics: Record<string, Summary3>
  /** Level tags: average 1-4. Yes/no tags: share of matches marked yes (0-1). */
  tags: Record<string, number>
  /** Start position id -> how many scouted matches began there (only when scouts record it). */
  starts: Record<string, number>
}

export interface StatOptions {
  /** Only the team's most recent N matches. */
  lastN?: number
  includePractice?: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100

function summary3(values: number[]): Summary3 {
  if (values.length === 0) return { avg: 0, median: 0, max: 0, min: 0, sd: 0 }
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const mean = values.reduce((s, v) => s + v, 0) / values.length
  const variance = values.length < 2 ? 0 : values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1)
  return {
    avg: round2(mean),
    median: round2(median),
    max: round2(sorted[sorted.length - 1]),
    min: round2(sorted[0]),
    sd: round2(Math.sqrt(variance)),
  }
}

/** One averaged metric set per team per match (two scouts on one robot count as one match). */
function perMatch(records: MatchRecord[], season: Season) {
  const groups = new Map<string, MatchRecord[]>()
  for (const r of records) {
    const key = `${r.header.teamNumber}|${r.header.practice ? 'p' : 'q'}|${r.header.matchNumber}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  return [...groups.values()].map((group) => {
    const played = group.filter((r) => !r.noShow)
    const metrics: Metrics = {}
    const sums = played.map((r) => summarize(r, season))
    for (const m of sums) for (const [k, v] of Object.entries(m)) metrics[k] = (metrics[k] ?? 0) + v / sums.length
    return { team: group[0].header.teamNumber, match: group[0].header.matchNumber, noShow: played.length === 0, metrics, records: played }
  })
}

export interface TeamMatch {
  match: number
  noShow: boolean
  metrics: Metrics
  records: MatchRecord[]
}

/** One team's matches in match order (two scouts averaged), for charts and the outlier check. */
export function teamMatches(records: MatchRecord[], season: Season, team: number, opts: StatOptions = {}): TeamMatch[] {
  const used = records.filter((r) => r.header.teamNumber === team && !r.disabled && (opts.includePractice || !r.header.practice))
  const all = perMatch(used, season)
    .map((m) => ({ match: m.match, noShow: m.noShow, metrics: m.metrics, records: m.records.length ? m.records : used.filter((r) => r.header.matchNumber === m.match) }))
    .sort((a, b) => a.match - b.match)
  return opts.lastN ? all.slice(-opts.lastN) : all
}

/** Metrics where a smaller number is better (time spent broken). */
const LOWER_IS_BETTER = new Set(['incap.sec'])

/** Team -> metric key -> rank (1 = best, ties share a rank), over teams with data. */
export function metricRanks(stats: TeamStat[], season: Season): Map<number, Record<string, number>> {
  const ranks = new Map<number, Record<string, number>>(stats.map((s) => [s.team, {}]))
  const withData = stats.filter((s) => s.matches > 0)
  for (const c of statColumns(season)) {
    const sign = LOWER_IS_BETTER.has(c.key) ? 1 : -1
    const sorted = [...withData].sort((a, b) => sign * (a.metrics[c.key].avg - b.metrics[c.key].avg))
    sorted.forEach((s, i) => {
      const prev = sorted[i - 1]
      const rank = prev && prev.metrics[c.key].avg === s.metrics[c.key].avg ? ranks.get(prev.team)![c.key] : i + 1
      ranks.get(s.team)![c.key] = rank
    })
  }
  return ranks
}

export function teamStats(records: MatchRecord[], season: Season, opts: StatOptions = {}): TeamStat[] {
  const used = records.filter((r) => !r.disabled && (opts.includePractice || !r.header.practice))
  const byTeam = new Map<number, ReturnType<typeof perMatch>>()
  for (const m of perMatch(used, season)) byTeam.set(m.team, [...(byTeam.get(m.team) ?? []), m])

  const columns = statColumns(season)
  const stats: TeamStat[] = [...byTeam.entries()].map(([team, all]) => {
    const played = all.filter((m) => !m.noShow).sort((a, b) => a.match - b.match)
    const window = opts.lastN ? played.slice(-opts.lastN) : played
    const metrics: Record<string, Summary3> = {}
    for (const c of columns) metrics[c.key] = summary3(window.map((m) => m.metrics[c.key] ?? 0))
    const tags: Record<string, number> = {}
    for (const tag of season.tags) {
      const values = window.flatMap((m) => m.records.map((r) => r.tags[tag.id])).filter((v) => v !== undefined)
      if (values.length === 0) continue
      tags[tag.id] = round2(values.reduce<number>((s, v) => s + (typeof v === 'boolean' ? (v ? 1 : 0) : v), 0) / values.length)
    }
    const starts: Record<string, number> = {}
    for (const m of window) {
      const start = m.records.find((r) => r.start)?.start
      if (start) starts[start] = (starts[start] ?? 0) + 1
    }
    return { team, matches: window.length, noShows: all.filter((m) => m.noShow).length, metrics, tags, starts }
  })
  return stats.sort((a, b) => b.metrics['points.total'].avg - a.metrics['points.total'].avg || a.team - b.team)
}
