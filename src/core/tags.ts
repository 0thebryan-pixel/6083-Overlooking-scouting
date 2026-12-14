// Core: tag counts for the Tags page and Team page. Counts how often scouts gave each tag (per
// level for 1-4 tags, "yes" answers for yes/no tags) per team, and filters teams by tag chips
// combined with AND or OR.
import type { MatchRecord } from './match'
import type { Season } from './season'

export interface TagCount {
  tag: string
  /** Set for level (1-4) tags: one count per level given. */
  level?: number
  count: number
  matches: number[]
}

/** A filter chip: a tag, optionally one level of it. */
export interface TagFilter {
  tag: string
  level?: number
}

/** Team -> tag counts, over enabled, non-practice records. */
export function tagCounts(records: MatchRecord[], season: Season): Map<number, TagCount[]> {
  const out = new Map<number, TagCount[]>()
  for (const r of records) {
    if (r.disabled || r.header.practice) continue
    const list = out.get(r.header.teamNumber) ?? []
    out.set(r.header.teamNumber, list)
    for (const def of season.tags) {
      const value = r.tags[def.id]
      if (value === undefined || value === false) continue
      const level = def.kind === 'level' ? Number(value) : undefined
      let entry = list.find((c) => c.tag === def.id && c.level === level)
      if (!entry) {
        entry = level === undefined ? { tag: def.id, count: 0, matches: [] } : { tag: def.id, level, count: 0, matches: [] }
        list.push(entry)
      }
      entry.count++
      if (!entry.matches.includes(r.header.matchNumber)) entry.matches.push(r.header.matchNumber)
    }
  }
  for (const list of out.values()) for (const c of list) c.matches.sort((a, b) => a - b)
  return out
}

export function countFor(list: TagCount[] | undefined, f: TagFilter): number {
  return (list ?? []).filter((c) => c.tag === f.tag && (f.level === undefined || c.level === f.level)).reduce((s, c) => s + c.count, 0)
}

/** Teams (sorted by number) whose counts match all (AND) or any (OR) of the chips. */
export function filterTeams(counts: Map<number, TagCount[]>, filters: TagFilter[], mode: 'and' | 'or'): number[] {
  const teams = [...counts.keys()].sort((a, b) => a - b)
  if (filters.length === 0) return teams
  return teams.filter((team) => {
    const hits = filters.map((f) => countFor(counts.get(team), f) > 0)
    return mode === 'and' ? hits.every(Boolean) : hits.some(Boolean)
  })
}

/** Most of the given tag (or tag level) first; ties by team number. */
export function sortByTag(teams: number[], counts: Map<number, TagCount[]>, f: TagFilter): number[] {
  return [...teams].sort((a, b) => countFor(counts.get(b), f) - countFor(counts.get(a), f) || a - b)
}
