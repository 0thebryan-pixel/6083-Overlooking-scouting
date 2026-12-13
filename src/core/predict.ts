// Core: simple score prediction for a scheduled match: each alliance's predicted score is the sum
// of its three teams' average total points. Teams with no data count as 0 and are listed.
import { STATIONS } from './match'
import type { TeamStat } from './stats'
import type { ScheduledMatch } from './tba'

export interface Prediction {
  red: number
  blue: number
  favourite: 'red' | 'blue' | 'even'
  unknownTeams: number[]
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function predictMatch(match: ScheduledMatch, stats: TeamStat[]): Prediction {
  const byTeam = new Map(stats.filter((s) => s.matches > 0).map((s) => [s.team, s.metrics['points.total'].avg]))
  const unknownTeams: number[] = []
  const total = (color: 'red' | 'blue') =>
    round1(
      STATIONS.filter((s) => s.startsWith(color)).reduce((sum, s) => {
        const team = match.teams[s]
        const avg = byTeam.get(team)
        if (avg === undefined) unknownTeams.push(team)
        return sum + (avg ?? 0)
      }, 0),
    )
  const red = total('red')
  const blue = total('blue')
  return { red, blue, favourite: red > blue ? 'red' : blue > red ? 'blue' : 'even', unknownTeams }
}
