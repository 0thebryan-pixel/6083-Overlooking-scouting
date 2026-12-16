// Core: scout roster settings. The roster (scout names; its length is the number of scouts) is
// saved per device in localStorage and falls back to ROSTER in config/team.ts. The hub uses it for
// the rotation; phones use it for the "pick your name" list (an assignment QR also sets the name).
import { local } from '../shared/kv'
const KEY = 'app.roster'
/** Scouts per match: one per robot. The roster needs at least this many. */
export const MIN_SCOUTS = 6
export const MAX_SCOUTS = 30

export function loadRoster(fallback: string[]): string[] {
  try {
    const saved = JSON.parse(local.get(KEY) ?? 'null') as unknown
    if (Array.isArray(saved) && saved.every((n) => typeof n === 'string') && saved.length > 0) return saved
  } catch {
    // Broken value: use the default roster.
  }
  return fallback
}

export function saveRoster(roster: string[]): void {
  local.set(KEY, JSON.stringify(roster.map((n) => n.trim())))
}

export function clearRoster(): void {
  local.remove(KEY)
}

export function resizeRoster(roster: string[], count: number): string[] {
  if (count <= roster.length) return roster.slice(0, count)
  return [...roster, ...Array.from({ length: count - roster.length }, (_, i) => `Scout ${roster.length + i + 1}`)]
}

export type RosterProblem = 'tooFew' | 'blank' | 'duplicate'

export function checkRoster(roster: string[]): RosterProblem | undefined {
  if (roster.length < MIN_SCOUTS) return 'tooFew'
  const names = roster.map((n) => n.trim())
  if (names.some((n) => n === '')) return 'blank'
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return 'duplicate'
  return undefined
}
