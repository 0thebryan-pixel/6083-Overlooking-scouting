// Core: match predictions. Each alliance's predicted score is the sum of its three teams' average
// total points; win chance treats each alliance score as a normal distribution (team averages and
// standard deviations added up). A team's spread is at least 20% of its average (one or two matches
// can't show how much a robot really varies), and win chances stay within 1-99%.
// Ranking points come from the season's optional ranking rules.
import { STATIONS } from './match'
import type { Season } from './season'
import type { TeamStat } from './stats'
import type { ScheduledMatch } from './tba'

export interface Prediction {
  red: number
  blue: number
  favourite: 'red' | 'blue' | 'even'
  /** Chance red wins, 0-1 (blue's is 1 - redWin). */
  redWin: number
  unknownTeams: number[]
}

/** Smallest spread a team gets, as a share of its average. */
const MIN_SD_SHARE = 0.2
/** Highest win chance shown: nothing in a robot match is certain. */
const MAX_WIN = 0.99

const round1 = (n: number) => Math.round(n * 10) / 10
const round2 = (n: number) => Math.round(n * 100) / 100

/** Standard normal cumulative distribution (Abramowitz-Stegun 7.1.26, error < 1e-7). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2))
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  const erf = 1 - poly * Math.exp(-(z * z) / 2)
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2
}

const sideTeams = (match: ScheduledMatch, color: 'red' | 'blue') => STATIONS.filter((s) => s.startsWith(color)).map((s) => match.teams[s])

export function predictMatch(match: ScheduledMatch, stats: TeamStat[]): Prediction {
  const byTeam = new Map(stats.filter((s) => s.matches > 0).map((s) => [s.team, s.metrics['points.total']]))
  const unknownTeams: number[] = []
  const side = (color: 'red' | 'blue') =>
    sideTeams(match, color).reduce(
      (acc, team) => {
        const m = byTeam.get(team)
        if (!m) unknownTeams.push(team)
        const sd = m ? Math.max(m.sd, MIN_SD_SHARE * m.avg) : 0
        return { mean: acc.mean + (m?.avg ?? 0), variance: acc.variance + sd ** 2 }
      },
      { mean: 0, variance: 0 },
    )
  const r = side('red')
  const b = side('blue')
  const spread = Math.sqrt(r.variance + b.variance)
  const diff = r.mean - b.mean
  const raw = spread === 0 ? (diff > 0 ? 1 : diff < 0 ? 0 : 0.5) : normalCdf(diff / spread)
  const redWin = round2(Math.min(MAX_WIN, Math.max(1 - MAX_WIN, raw)))
  const red = round1(r.mean)
  const blue = round1(b.mean)
  return { red, blue, favourite: red > blue ? 'red' : blue > red ? 'blue' : 'even', redWin, unknownTeams }
}

export interface AllianceRp {
  /** Bonus RP ids predicted (alliance reaches 90% of the threshold). */
  bonus: string[]
  /** Expected RP: win chance x win RP + predicted bonus RP (ties are too rare to model). */
  expected: number
}

/** Share of the threshold at which a bonus RP is predicted (their rule of thumb). */
const BONUS_SHARE = 0.9

export function predictRp(match: ScheduledMatch, stats: TeamStat[], season: Season): { red: AllianceRp; blue: AllianceRp } {
  const rules = season.ranking ?? { win: 0, tie: 0, bonus: [] }
  const p = predictMatch(match, stats)
  const byTeam = new Map(stats.map((s) => [s.team, s]))
  const metricSum = (color: 'red' | 'blue', key: string) =>
    sideTeams(match, color).reduce((sum, t) => {
      const stat = byTeam.get(t)
      const value = key.startsWith('tag.') ? stat?.tags[key.slice(4)] : stat?.metrics[key]?.avg
      return sum + (value ?? 0)
    }, 0)
  const side = (color: 'red' | 'blue', win: number): AllianceRp => {
    const bonus = rules.bonus.filter((b) => metricSum(color, b.metric) >= BONUS_SHARE * b.threshold)
    const expected = win * rules.win + bonus.reduce((s, b) => s + b.rp, 0)
    return { bonus: bonus.map((b) => b.id), expected: round2(expected) }
  }
  return { red: side('red', p.redWin), blue: side('blue', 1 - p.redWin) }
}
