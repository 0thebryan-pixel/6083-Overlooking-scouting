// Core: team stats for the hub. Turns match records into per-team avg / median / max of every
// metric from summarize(), with options for "last N matches" and including practice records.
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
}

export interface TeamStat {
  team: number
  /** Matches with data (no-shows not counted). */
  matches: number
  noShows: number
  metrics: Record<string, Summary3>
  /** Level tags: average 1-4. Yes/no tags: share of matches marked yes (0-1). */
  tags: Record<string, number>
}

export interface StatOptions {
  /** Only the team's most recent N matches. */
  lastN?: number
  includePractice?: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100

function summary3(values: number[]): Summary3 {
  if (values.length === 0) return { avg: 0, median: 0, max: 0 }
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  return { avg: round2(values.reduce((s, v) => s + v, 0) / values.length), median: round2(median), max: sorted[sorted.length - 1] }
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
    return { team, matches: window.length, noShows: all.filter((m) => m.noShow).length, metrics, tags }
  })
  return stats.sort((a, b) => b.metrics['points.total'].avg - a.metrics['points.total'].avg || a.team - b.team)
}
