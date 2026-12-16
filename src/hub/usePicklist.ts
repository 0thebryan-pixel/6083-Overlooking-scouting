// Front-end: the saved pick list as other hub pages see it (e.g. the Tags page). Gives each
// team's place, and moves a team to the top, under a divider, or to the bottom, or toggles
// do-not-pick, saving the same state the Pick list page uses.
import { useEffect, useMemo, useState } from 'react'
import type { MatchRecord } from '../core/match'
import { mergeWithDividers, moveItem, rankTeams, type PickRow } from '../core/picklist'
import type { Season } from '../core/season'
import { teamStats } from '../core/stats'
import { loadPicklist, savePicklist, type StoredPicklist } from './storage'

export function usePicklist(records: MatchRecord[] | undefined, season: Season) {
  const [state, setState] = useState<StoredPicklist>()
  useEffect(() => {
    void loadPicklist().then((p) => setState(p ?? { weights: { ...season.pickWeights }, order: [], picked: [], dnp: [] }))
  }, [season])
  const ranked = useMemo(() => (records && state ? rankTeams(teamStats(records, season), state.weights).map((r) => r.team) : []), [records, season, state])
  const rows: PickRow[] = state ? mergeWithDividers(state.order, ranked) : []
  const dividers = rows.filter((r): r is string => typeof r === 'string')
  const update = (next: StoredPicklist) => {
    setState(next)
    void savePicklist(next)
  }
  /** 1-based place among teams not marked do-not-pick, or undefined. */
  const place = (team: number) => {
    if (!state || state.dnp.includes(team)) return undefined
    const i = rows.filter((r): r is number => typeof r === 'number' && !state.dnp.includes(r)).indexOf(team)
    return i === -1 ? undefined : i + 1
  }
  const moveTo = (team: number, where: 'top' | 'bottom' | { below: string }) => {
    if (!state) return
    const index = where === 'top' ? 0 : where === 'bottom' ? rows.length : rows.indexOf(where.below) + 1
    // Moving a team means it's wanted, so it also leaves the do-not-pick list.
    update({ ...state, order: moveItem(rows, team, index), dnp: state.dnp.filter((x) => x !== team) })
  }
  const toggleDnp = (team: number) => {
    if (!state) return
    update({ ...state, order: rows, dnp: state.dnp.includes(team) ? state.dnp.filter((x) => x !== team) : [...state.dnp, team] })
  }
  return { ready: !!state, dividers, isDnp: (team: number) => !!state?.dnp.includes(team), place, moveTo, toggleDnp }
}
