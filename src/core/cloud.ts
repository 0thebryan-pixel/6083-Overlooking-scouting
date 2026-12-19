// Core: cloud sync client. Talks to the Cloudflare Worker in cloud/ (routes listed in
// cloud/src/index.ts): pushes the hub's records, pulls what changed since the last sync, and
// merges them with the same rules as a QR scan (addRecord). Off until a team key is saved in
// Settings; QR codes keep working without it.
import type { MatchRecord } from './match'
import { addRecord, recordKey } from './records'

export interface CloudConfig {
  /** Server address, e.g. https://overlooking-scouting.example.workers.dev. Blank = this site. */
  url: string
  /** TEAM_KEY (read + write) or VIEW_KEY (read only) set on the server. */
  key: string
}

export type CloudRole = 'write' | 'read' | 'none'
export type CloudStateName = 'event' | 'picklist' | 'notes' | 'statbotics'

export interface PushResult {
  added: number
  replaced: number
  duplicate: number
  time: number
}

/** status 0 = offline or the server could not be reached. */
export class CloudError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Records sent per request (the server takes at most 100). Small chunks keep each request
 * well inside the free plan's 10 ms CPU limit per request. */
export const PUSH_CHUNK = 25

/** Builds the full API address. A blank url means the API on the site that serves the app. */
export function apiUrl(cfg: CloudConfig, path: string, base = (globalThis as { location?: { href: string } }).location?.href ?? 'http://localhost/'): string {
  const root = cfg.url.trim() ? cfg.url.trim().replace(/\/+$/, '') + '/' : new URL('/', base).href
  return new URL(`api/${path.replace(/^\/+/, '')}`, root).href
}

export function cloudClient(cfg: CloudConfig, fetchFn: typeof fetch = (...a) => fetch(...a)) {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response
    try {
      res = await fetchFn(apiUrl(cfg, path), {
        method,
        headers: { Authorization: `Bearer ${cfg.key}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new CloudError('offline or server unreachable', 0)
    }
    const data = (await res.json().catch(() => ({}))) as T & { error?: string }
    if (!res.ok) throw new CloudError(data.error ?? `HTTP ${res.status}`, res.status)
    return data
  }

  return {
    health: () => call<{ ok: boolean; role: CloudRole; time: number; tba: boolean }>('GET', 'health'),

    /** Sends records in chunks and adds up the server's counts. */
    async pushRecords(records: MatchRecord[]): Promise<PushResult> {
      const total: PushResult = { added: 0, replaced: 0, duplicate: 0, time: 0 }
      for (let i = 0; i < records.length; i += PUSH_CHUNK) {
        const r = await call<PushResult>('POST', 'records', { records: records.slice(i, i + PUSH_CHUNK) })
        total.added += r.added
        total.replaced += r.replaced
        total.duplicate += r.duplicate
        total.time = r.time
      }
      return total
    },

    pullRecords(since = 0, eventKey?: string) {
      const q = new URLSearchParams({ since: String(since) })
      if (eventKey) q.set('event', eventKey)
      return call<{ records: MatchRecord[]; time: number }>('GET', `records?${q}`)
    },

    getState: <T>(name: CloudStateName) => call<{ data: T | null; updatedAt: number | null }>('GET', `state/${name}`),
    putState: (name: CloudStateName, data: unknown) => call<{ updatedAt: number }>('PUT', `state/${name}`, { data }),

    /** The Blue Alliance through the server's key (path like /event/2027twtp/matches). */
    tba: (tbaPath: string) => call<unknown>('GET', `tba/${tbaPath.replace(/^\/+/, '')}`),
  }
}

export type CloudClient = ReturnType<typeof cloudClient>

export interface SyncResult {
  records: MatchRecord[]
  pushed?: PushResult
  pulled: { added: number; replaced: number; duplicate: number }
  /** Pass as `since` next time. */
  time: number
  /** Fingerprint of each record as the server has it; pass back next time. */
  sent: Record<string, string>
}

/** Hub sync: push the local records the server doesn't have yet in this exact form (a read-only
 * key skips this), then pull what changed since `since` and merge it. Pushing first means the
 * hub's own edits are on the server before the pull. `sent` remembers what is already up there,
 * so a sync during an event uploads only new or edited records, not the whole event again. */
export async function syncRecords(
  local: MatchRecord[],
  client: CloudClient,
  since: number,
  canWrite: boolean,
  sent: Record<string, string> = {},
): Promise<SyncResult> {
  const known = { ...sent }
  const changed = canWrite ? local.filter((r) => known[recordKey(r.header)] !== fingerprint(r)) : []
  // A hub push always says whether a record is disabled, so the server can clear the mark too.
  const pushed = changed.length ? await client.pushRecords(changed.map((r) => ({ ...r, disabled: !!r.disabled }))) : undefined
  for (const r of changed) known[recordKey(r.header)] = fingerprint(r)
  const pull = await client.pullRecords(since)
  let records = local
  const pulled = { added: 0, replaced: 0, duplicate: 0 }
  for (const r of pull.records) {
    known[recordKey(r.header)] = fingerprint(r)
    const mine = records.find((x) => recordKey(x.header) === recordKey(r.header))
    if (mine && sameRecord(mine, r)) {
      pulled.duplicate++
      continue
    }
    const result = addRecord(records, r)
    records = result.records
    pulled[result.status]++
  }
  return { records, pushed, pulled, time: pull.time, sent: known }
}

/** Short hash of a record's content (FNV-1a), equal for records that sameRecord calls equal. */
export function fingerprint(r: MatchRecord): string {
  const text = stable({ ...r, disabled: !!r.disabled })
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16)
}

/** Same record, ignoring key order and treating a missing `disabled` as false. */
export function sameRecord(a: MatchRecord, b: MatchRecord): boolean {
  const norm = (r: MatchRecord) => stable({ ...r, disabled: !!r.disabled })
  return norm(a) === norm(b)
}

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(v)
}
