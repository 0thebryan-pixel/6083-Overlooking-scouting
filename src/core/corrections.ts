// Core: hand corrections to a record's counts, used when the Check page shows a mismatch with
// TBA. Setting an action's count in one phase removes its latest taps or adds new ones at the
// end of that phase's taps, so stats, points and the TBA check all follow the new number.
import type { LoggedAction, MatchRecord } from './match'
import type { Season } from './season'

/** How many times `action` was logged in `phase`. */
export const countOf = (record: MatchRecord, action: string, phase: string) =>
  record.log.filter((a) => a.action === action && a.phase === phase).length

export function setActionCount(record: MatchRecord, season: Season, action: string, phase: string, count: number): MatchRecord {
  const target = Math.max(0, Math.round(count))
  const current = countOf(record, action, phase)
  if (target === current) return record
  let log: LoggedAction[]
  if (target < current) {
    // Drop the latest taps of this action in this phase.
    let toDrop = current - target
    log = [...record.log]
    for (let i = log.length - 1; i >= 0 && toDrop > 0; i--) {
      if (log[i].action === action && log[i].phase === phase) {
        log.splice(i, 1)
        toDrop--
      }
    }
  } else {
    // Add taps just after the last thing logged in this phase (or at the phase start).
    let start = 0
    for (const p of season.phases) {
      if (p.id === phase) break
      start += p.durationSec
    }
    const inPhase = record.log.filter((a) => a.phase === phase)
    const from = inPhase.length ? Math.max(...inPhase.map((a) => a.t)) : start
    const added = Array.from({ length: target - current }, (_, i): LoggedAction => ({ action, phase, t: Math.round((from + 0.1 * (i + 1)) * 10) / 10 }))
    log = [...record.log, ...added].sort((a, b) => a.t - b.t)
  }
  return { ...record, log }
}

/** The action + phase cells a hand correction should offer for some TBA checks. */
export function correctionCells(season: Season, checkIds: string[]): { action: string; phase: string; label: string }[] {
  const cells: { action: string; phase: string; label: string }[] = []
  for (const check of season.tbaChecks.filter((c) => checkIds.includes(c.id))) {
    for (const part of check.sum) {
      const def = season.actions.find((a) => a.id === part.action)
      if (!def) continue
      for (const phase of part.phase ? [part.phase] : def.phases) {
        if (cells.some((c) => c.action === def.id && c.phase === phase)) continue
        const phaseLabel = season.phases.find((p) => p.id === phase)?.label ?? phase
        cells.push({ action: def.id, phase, label: `${def.label} · ${phaseLabel}` })
      }
    }
  }
  return cells
}
