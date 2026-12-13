// Core: The Blue Alliance (TBA) data. Converts TBA API JSON (matches, teams) or a pasted
// schedule into our schedule format, and fetches from the TBA API when the hub is online.
import { STATIONS, type Station } from './match'

export interface ScheduledMatch {
  matchNumber: number
  teams: Record<Station, number>
  /** True once TBA has a final score. */
  played: boolean
  /** TBA score_breakdown per alliance, used for validation. */
  breakdown?: { red: Record<string, unknown>; blue: Record<string, unknown> }
  /** Final alliance scores, when played. */
  score?: { red: number; blue: number }
}

export interface EventTeam {
  number: number
  name: string
}

interface TbaMatch {
  comp_level: string
  match_number: number
  alliances: { red: { score: number; team_keys: string[] }; blue: { score: number; team_keys: string[] } }
  score_breakdown?: { red: Record<string, unknown>; blue: Record<string, unknown> } | null
}

const teamNumber = (key: string) => Number(key.replace(/^frc/, ''))

/** Qualification matches only (playoffs are scouted in override mode). */
export function parseTbaMatches(json: unknown): ScheduledMatch[] {
  return (json as TbaMatch[])
    .filter((m) => m.comp_level === 'qm')
    .sort((a, b) => a.match_number - b.match_number)
    .map((m) => {
      const [red1, red2, red3] = m.alliances.red.team_keys.map(teamNumber)
      const [blue1, blue2, blue3] = m.alliances.blue.team_keys.map(teamNumber)
      const played = m.alliances.red.score >= 0 && m.alliances.blue.score >= 0
      const out: ScheduledMatch = { matchNumber: m.match_number, teams: { red1, red2, red3, blue1, blue2, blue3 }, played }
      if (played) out.score = { red: m.alliances.red.score, blue: m.alliances.blue.score }
      if (m.score_breakdown) out.breakdown = m.score_breakdown
      return out
    })
}

export function parseTbaTeams(json: unknown): EventTeam[] {
  return (json as { team_number: number; nickname: string }[])
    .map((t) => ({ number: t.team_number, name: t.nickname }))
    .sort((a, b) => a.number - b.number)
}

export type ParseScheduleResult = { ok: true; schedule: ScheduledMatch[] } | { ok: false; error: string }

/** Fallback when TBA is unreachable: one line per match, "match red1 red2 red3 blue1 blue2 blue3". */
export function parseScheduleText(text: string): ParseScheduleResult {
  const schedule: ScheduledMatch[] = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    const nums = line.split(/[\s,]+/).map(Number)
    if (nums.length !== 7 || nums.some((n) => !Number.isInteger(n) || n <= 0)) {
      return { ok: false, error: `Line ${i + 1}: need 7 numbers (match + 6 teams)` }
    }
    const teams = Object.fromEntries(STATIONS.map((s, j) => [s, nums[j + 1]])) as Record<Station, number>
    schedule.push({ matchNumber: nums[0], teams, played: false })
  }
  return { ok: true, schedule }
}

const TBA_BASE = 'https://www.thebluealliance.com/api/v3'

/** Calls the TBA API (needs a read key from thebluealliance.com/account). */
export async function fetchTba(path: string, apiKey: string, fetchFn: typeof fetch = fetch): Promise<unknown> {
  const res = await fetchFn(`${TBA_BASE}${path}`, { headers: { 'X-TBA-Auth-Key': apiKey } })
  if (!res.ok) throw new Error(`TBA ${res.status} for ${path}`)
  return res.json()
}

export async function fetchEvent(eventKey: string, apiKey: string, fetchFn: typeof fetch = fetch) {
  const [matches, teams] = await Promise.all([
    fetchTba(`/event/${eventKey}/matches`, apiKey, fetchFn),
    fetchTba(`/event/${eventKey}/teams/simple`, apiKey, fetchFn),
  ])
  return { schedule: parseTbaMatches(matches), teams: parseTbaTeams(teams) }
}
