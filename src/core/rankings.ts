// Core: rankings. Current rankings add up ranking points from played matches (TBA's "rp" in the
// score breakdown when there, otherwise win/tie RP from the score); predicted rankings add each
// team's expected RP from its unplayed matches (see predictRp).
import { STATIONS } from './match'
import { predictRp } from './predict'
import type { Season } from './season'
import type { TeamStat } from './stats'
import type { ScheduledMatch } from './tba'

export interface RankingRow {
  team: number
  played: number
  totalRp: number
  meanRp: number
  rank: number
  predictedRp: number
  predictedRank: number
}

const round2 = (n: number) => Math.round(n * 100) / 100
const sides = ['red', 'blue'] as const
const teamsOf = (m: ScheduledMatch, color: 'red' | 'blue') => STATIONS.filter((s) => s.startsWith(color)).map((s) => m.teams[s])

function actualRp(m: ScheduledMatch, color: 'red' | 'blue', season: Season): number {
  const fromTba = m.breakdown?.[color]?.rp
  if (typeof fromTba === 'number') return fromTba
  if (!m.score) return 0
  const other = color === 'red' ? 'blue' : 'red'
  const rules = season.ranking ?? { win: 2, tie: 1, bonus: [] }
  return m.score[color] > m.score[other] ? rules.win : m.score[color] === m.score[other] ? rules.tie : 0
}

/** Ranks by a value, best first; ties share a rank. */
function rankBy<T>(rows: T[], value: (r: T) => number, tie: (r: T) => number): Map<T, number> {
  const sorted = [...rows].sort((a, b) => value(b) - value(a) || tie(a) - tie(b))
  const out = new Map<T, number>()
  sorted.forEach((r, i) => out.set(r, i > 0 && value(sorted[i - 1]) === value(r) ? out.get(sorted[i - 1])! : i + 1))
  return out
}

export function currentRankings(schedule: ScheduledMatch[], season: Season): RankingRow[] {
  return predictedRankings(schedule, [], season)
}

export function predictedRankings(schedule: ScheduledMatch[], stats: TeamStat[], season: Season): RankingRow[] {
  const rows = new Map<number, { team: number; played: number; totalRp: number; future: number }>()
  const row = (team: number) => rows.get(team) ?? rows.set(team, { team, played: 0, totalRp: 0, future: 0 }).get(team)!
  for (const m of schedule) {
    const rp = m.played ? undefined : stats.length ? predictRp(m, stats, season) : undefined
    for (const color of sides) {
      for (const team of teamsOf(m, color)) {
        const r = row(team)
        if (m.played) {
          r.played++
          r.totalRp += actualRp(m, color, season)
        } else if (rp) {
          r.future += rp[color].expected
        }
      }
    }
  }
  const list = [...rows.values()]
  const meanRp = (r: (typeof list)[number]) => (r.played ? r.totalRp / r.played : 0)
  const rank = rankBy(list, meanRp, (r) => r.team)
  const predRank = rankBy(list, (r) => round2(r.totalRp + r.future), (r) => r.team)
  return list
    .map((r) => ({
      team: r.team,
      played: r.played,
      totalRp: r.totalRp,
      meanRp: round2(meanRp(r)),
      rank: rank.get(r)!,
      predictedRp: round2(r.totalRp + r.future),
      predictedRank: predRank.get(r)!,
    }))
    .sort((a, b) => a.rank - b.rank)
}
