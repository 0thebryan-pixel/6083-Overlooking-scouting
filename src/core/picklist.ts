// Core: basic pick list. Scores each team as a weighted sum of its averages (weights start from
// the season config and can be changed on the hub), and keeps a manual drag order on top of it.
import type { TeamStat } from './stats'

/** Metric key (e.g. "points.teleop", "defense.sec", "tag.driver_skill") -> weight. */
export type Weights = Record<string, number>

const round1 = (n: number) => Math.round(n * 10) / 10

export function pickScore(stat: TeamStat, weights: Weights): number {
  let score = 0
  for (const [key, weight] of Object.entries(weights)) {
    const value = key.startsWith('tag.') ? stat.tags[key.slice(4)] : stat.metrics[key]?.avg
    score += weight * (value ?? 0)
  }
  return round1(score)
}

export function rankTeams(stats: TeamStat[], weights: Weights): { team: number; score: number }[] {
  return stats
    .map((s) => ({ team: s.team, score: pickScore(s, weights) }))
    .sort((a, b) => b.score - a.score || a.team - b.team)
}

/** Saved manual order first (only teams still present), then any new teams in ranked order. */
export function mergeOrder(saved: number[], ranked: number[]): number[] {
  const present = new Set(ranked)
  const kept = saved.filter((t) => present.has(t))
  const keptSet = new Set(kept)
  return [...kept, ...ranked.filter((t) => !keptSet.has(t))]
}

export function moveTeam(order: number[], team: number, toIndex: number): number[] {
  const rest = order.filter((t) => t !== team)
  rest.splice(Math.max(0, Math.min(toIndex, rest.length)), 0, team)
  return rest
}

/** A pick-list row: a team number, or a divider id (named tier like "1st pick"). */
export type PickRow = number | string

/** Like mergeOrder, but divider rows stay where the user put them. */
export function mergeWithDividers(saved: PickRow[], ranked: number[]): PickRow[] {
  const present = new Set(ranked)
  const kept = saved.filter((r) => typeof r === 'string' || present.has(r))
  const keptTeams = new Set(kept.filter((r): r is number => typeof r === 'number'))
  return [...kept, ...ranked.filter((t) => !keptTeams.has(t))]
}

export function moveItem(rows: PickRow[], item: PickRow, toIndex: number): PickRow[] {
  const rest = rows.filter((r) => r !== item)
  rest.splice(Math.max(0, Math.min(toIndex, rest.length)), 0, item)
  return rest
}

/** Team -> places moved since the order was locked (positive = moved up the list). */
export function changeSinceLock(current: number[], locked: number[]): Map<number, number> {
  const was = new Map(locked.map((t, i) => [t, i]))
  return new Map(current.filter((t) => was.has(t)).map((t, i) => [t, was.get(t)! - i]))
}
