// Core: partner check ("Our matches"). Lists our upcoming matches with partners and opponents,
// and for any team: broken tags, no-shows, incap time and endgame result per match, plus
// which of our matches they share with us (partner or opponent).
import { STATIONS, type MatchRecord } from './match'
import type { Season } from './season'
import type { ScheduledMatch } from './tba'

export interface OurMatch {
  match: number
  alliance: 'red' | 'blue'
  partners: number[]
  opponents: number[]
}

const allianceTeams = (m: ScheduledMatch, color: 'red' | 'blue') => STATIONS.filter((s) => s.startsWith(color)).map((s) => m.teams[s])

/** Our matches TBA has not scored yet, in order. */
export function ourMatches(schedule: ScheduledMatch[], us: number): OurMatch[] {
  return schedule
    .filter((m) => !m.played)
    .flatMap((m) => {
      const red = allianceTeams(m, 'red')
      const blue = allianceTeams(m, 'blue')
      if (red.includes(us)) return [{ match: m.matchNumber, alliance: 'red' as const, partners: red.filter((t) => t !== us), opponents: blue }]
      if (blue.includes(us)) return [{ match: m.matchNumber, alliance: 'blue' as const, partners: blue.filter((t) => t !== us), opponents: red }]
      return []
    })
}

export function matchesTogether(schedule: ScheduledMatch[], us: number, team: number): { match: number; relation: 'partner' | 'opponent' }[] {
  return schedule.flatMap((m) => {
    const red = allianceTeams(m, 'red')
    const blue = allianceTeams(m, 'blue')
    const ourSide = red.includes(us) ? red : blue.includes(us) ? blue : undefined
    if (!ourSide || !(red.includes(team) || blue.includes(team)) || team === us) return []
    return [{ match: m.matchNumber, relation: ourSide.includes(team) ? ('partner' as const) : ('opponent' as const) }]
  })
}

export interface Reliability {
  broken: { tag: string; label: string; matches: number[] }[]
  noShows: number[]
  incap: { match: number; sec: number }[]
  endgame: { match: number; label: string }[]
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** How dependable a team has been: everything a pit visitor asks about before a match. */
export function reliability(records: MatchRecord[], season: Season, team: number): Reliability {
  const mine = records
    .filter((r) => r.header.teamNumber === team && !r.disabled && !r.header.practice)
    .sort((a, b) => a.header.matchNumber - b.header.matchNumber)
  const brokenTags = season.tags.filter((t) => t.category === 'Broken' && t.kind === 'bool')
  const unique = (ns: number[]) => [...new Set(ns)]
  return {
    broken: brokenTags
      .map((t) => ({ tag: t.id, label: t.label, matches: unique(mine.filter((r) => r.tags[t.id] === true).map((r) => r.header.matchNumber)) }))
      .filter((b) => b.matches.length > 0),
    noShows: unique(mine.filter((r) => r.noShow).map((r) => r.header.matchNumber)),
    incap: mine
      .map((r) => ({ match: r.header.matchNumber, sec: round1(r.incap.reduce((s, i) => s + ((i.end ?? i.start) - i.start), 0)) }))
      .filter((i) => i.sec > 0),
    endgame: mine
      .filter((r) => r.endgame && !r.noShow)
      .map((r) => ({ match: r.header.matchNumber, label: season.endgame.find((o) => o.id === r.endgame)?.label ?? r.endgame! })),
  }
}
