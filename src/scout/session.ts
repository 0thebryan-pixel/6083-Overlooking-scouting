// Front-end: saves the scout's current screen, match in progress and last QR (localStorage),
// so switching pages, a reload, or a phone killing the browser tab loses nothing.
import { local } from '../shared/kv'
import type { MatchHeader, MatchState } from '../core/match'

export interface ScoutSession {
  screen: 'setup' | 'start' | 'match' | 'finish' | 'qr'
  header: MatchHeader
  match: MatchState
  /** Date.now() when the match started; the match clock counts from here. */
  startedAt: number
  payload: string
}

const KEY = 'scout.session'

export function loadSession(): ScoutSession | undefined {
  try {
    const raw = local.get(KEY)
    const session = raw ? (JSON.parse(raw) as ScoutSession) : undefined
    // A session saved by an older app version (different undo format) is not reused.
    return session && Array.isArray(session.match?.past) ? session : undefined
  } catch {
    return undefined
  }
}

export function saveSession(s: ScoutSession) {
  local.set(KEY, JSON.stringify(s))
}
