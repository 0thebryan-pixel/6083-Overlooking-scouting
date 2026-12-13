// Core: data snapshot for the drive coach or any teammate phone. The hub packs every team's
// averages and our upcoming matches into compact text for a looping QR; phones decode it read-only.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { STATIONS, type Station } from './match'
import type { Season } from './season'
import { statColumns, type TeamStat } from './stats'
import type { ScheduledMatch } from './tba'

export interface Snapshot {
  eventKey: string
  createdAt: string
  /** Metric keys, same order as each team's values. */
  columns: string[]
  teams: { team: number; matches: number; values: number[] }[]
  ourMatches: { matchNumber: number; teams: Record<Station, number> }[]
}

const PREFIX = 'D1'

export function buildSnapshot(input: {
  eventKey: string
  createdAt: string
  stats: TeamStat[]
  schedule: ScheduledMatch[]
  season: Season
  ourTeam: number
}): Snapshot {
  const columns = statColumns(input.season).map((c) => c.key)
  return {
    eventKey: input.eventKey,
    createdAt: input.createdAt,
    columns,
    teams: input.stats.map((s) => ({ team: s.team, matches: s.matches, values: columns.map((k) => Math.round(s.metrics[k].avg * 10) / 10) })),
    ourMatches: input.schedule
      .filter((m) => !m.played && Object.values(m.teams).includes(input.ourTeam))
      .map((m) => ({ matchNumber: m.matchNumber, teams: m.teams })),
  }
}

export function encodeSnapshot(s: Snapshot): string {
  const teams = s.teams.map((t) => [t.team, t.matches, ...t.values].join(':')).join(';')
  const matches = s.ourMatches.map((m) => [m.matchNumber, ...STATIONS.map((st) => m.teams[st])].join(':')).join(';')
  return compressToEncodedURIComponent([PREFIX, encodeURIComponent(s.eventKey), s.createdAt, s.columns.join(','), teams, matches].join('|'))
}

export function decodeSnapshot(payload: string): { ok: true; snapshot: Snapshot } | { ok: false; error: string } {
  let text: string | null = null
  try {
    text = decompressFromEncodedURIComponent(payload)
  } catch {
    text = null
  }
  const f = text?.split('|')
  if (!f || f.length !== 6 || f[0] !== PREFIX) return { ok: false, error: 'Not a data snapshot QR code' }
  const list = (s: string) => (s === '' ? [] : s.split(';'))
  return {
    ok: true,
    snapshot: {
      eventKey: decodeURIComponent(f[1]),
      createdAt: f[2],
      columns: f[3] === '' ? [] : f[3].split(','),
      teams: list(f[4]).map((row) => {
        const [team, matches, ...values] = row.split(':').map(Number)
        return { team, matches, values }
      }),
      ourMatches: list(f[5]).map((row) => {
        const [matchNumber, ...teams] = row.split(':').map(Number)
        return { matchNumber, teams: Object.fromEntries(STATIONS.map((st, i) => [st, teams[i]])) as Record<Station, number> }
      }),
    },
  }
}
