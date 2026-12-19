// Back-end (Cloudflare Worker): the cloud sync API logic (src/index.ts is the entry that exports it). Only paths under /api/ reach this code; the
// app itself is served as static files by Cloudflare (see wrangler.jsonc). Routes:
//   GET  /api/health                 is the server up, and what may this key do (no key needed)
//   GET  /api/records?event=&since=  records changed after `since` (server ms), optional event filter
//   POST /api/records                { records: MatchRecord[] } add or update, same rules as the hub
//   GET  /api/state/:name            one saved hub piece (event, picklist, notes, statbotics)
//   PUT  /api/state/:name            { data } replace that piece
//   GET  /api/tba/<path>             The Blue Alliance API through the server's TBA key, cached 60 s
// Every route but health needs "Authorization: Bearer <key>": TEAM_KEY may read and write,
// VIEW_KEY may only read.
import type { MatchRecord } from '../../src/core/match'
import { recordKey } from '../../src/core/records'

export interface Env {
  DB: D1Database
  TEAM_KEY?: string
  VIEW_KEY?: string
  TBA_KEY?: string
  ALLOWED_ORIGINS?: string
}

type Role = 'write' | 'read'

/** Most records one POST may carry. Kept small so one request stays inside the free plan's
 * 10 ms CPU limit; the app sends 25 at a time. */
export const MAX_BATCH = 100
export const STATE_NAMES = ['event', 'picklist', 'notes', 'statbotics'] as const
const TBA_BASE = 'https://www.thebluealliance.com/api/v3'
const STATIONS = ['red1', 'red2', 'red3', 'blue1', 'blue2', 'blue3']

export const handler = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const cors = corsHeaders(request, env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    let res: Response
    try {
      res = await route(request, env, ctx)
    } catch (err) {
      console.error(err)
      res = json({ error: 'server error' }, 500)
    }
    const out = new Response(res.body, res)
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v)
    return out
  },
} satisfies ExportedHandler<Env>

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname.replace(/\/+$/, '')
  const role = await roleFor(request, env)

  if (path === '/api/health' && request.method === 'GET') {
    return json({ ok: true, role: role ?? 'none', time: Date.now(), tba: !!env.TBA_KEY })
  }
  if (!env.TEAM_KEY) return json({ error: 'TEAM_KEY is not set on the server' }, 503)
  if (!role) return json({ error: 'missing or wrong key' }, 401)

  if (path === '/api/records') {
    if (request.method === 'GET') return getRecords(url, env)
    if (request.method === 'POST') return role === 'write' ? postRecords(request, env) : readOnly()
  }
  const state = path.match(/^\/api\/state\/([a-z]+)$/)
  if (state) {
    const name = state[1]
    if (!(STATE_NAMES as readonly string[]).includes(name)) return json({ error: `unknown state "${name}"` }, 404)
    if (request.method === 'GET') return getState(name, env)
    if (request.method === 'PUT') return role === 'write' ? putState(name, request, env) : readOnly()
  }
  if (path.startsWith('/api/tba/') && request.method === 'GET') return tbaProxy(path.slice('/api/tba'.length) + url.search, env, ctx)
  return json({ error: 'not found' }, 404)
}

// ---------- auth + CORS ----------

async function roleFor(request: Request, env: Env): Promise<Role | undefined> {
  const header = request.headers.get('Authorization') ?? ''
  const key = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!key) return undefined
  if (env.TEAM_KEY && (await sameText(key, env.TEAM_KEY))) return 'write'
  if (env.VIEW_KEY && (await sameText(key, env.VIEW_KEY))) return 'read'
  return undefined
}

/** Compares two keys in constant time (hashing first so different lengths leak nothing). */
async function sameText(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))])
  return crypto.subtle.timingSafeEqual(ha, hb)
}

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin')
  if (!origin) return {}
  const allowed = (env.ALLOWED_ORIGINS ?? '*').split(',').map((s) => s.trim())
  if (!allowed.includes('*') && !allowed.includes(origin)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

// ---------- records ----------

interface RecordRow {
  key: string
  data: string
  updated_at: number
}

async function getRecords(url: URL, env: Env): Promise<Response> {
  const since = Number(url.searchParams.get('since') ?? 0) || 0
  const event = url.searchParams.get('event')
  const now = Date.now()
  const stmt = event
    ? env.DB.prepare('SELECT key, data, updated_at FROM records WHERE event_key = ? AND updated_at > ? ORDER BY updated_at').bind(event, since)
    : env.DB.prepare('SELECT key, data, updated_at FROM records WHERE updated_at > ? ORDER BY updated_at').bind(since)
  const { results } = await stmt.all<RecordRow>()
  // `time` is taken before the query, so the next pull (since=time) cannot miss a row written meanwhile.
  return json({ records: results.map((r) => JSON.parse(r.data) as MatchRecord), time: now })
}

async function postRecords(request: Request, env: Env): Promise<Response> {
  const body = await readJson<{ records?: unknown }>(request)
  if (!body || !Array.isArray(body.records)) return json({ error: 'body must be { records: [...] }' }, 400)
  if (body.records.length > MAX_BATCH) return json({ error: `at most ${MAX_BATCH} records per request` }, 413)
  const bad = body.records.findIndex((r) => !isRecord(r))
  if (bad !== -1) return json({ error: `record ${bad} is not a valid match record` }, 400)
  const incoming = body.records as MatchRecord[]

  // Look up what is stored already, in chunks (D1 limits bound parameters per query).
  const keys = incoming.map((r) => recordKey(r.header))
  const existing = new Map<string, MatchRecord>()
  for (let i = 0; i < keys.length; i += 90) {
    const chunk = keys.slice(i, i + 90)
    const { results } = await env.DB.prepare(`SELECT key, data FROM records WHERE key IN (${chunk.map(() => '?').join(',')})`)
      .bind(...chunk)
      .all<{ key: string; data: string }>()
    for (const row of results) existing.set(row.key, JSON.parse(row.data) as MatchRecord)
  }

  const now = Date.now()
  const counts = { added: 0, replaced: 0, duplicate: 0 }
  const writes: D1PreparedStatement[] = []
  const seen = new Map<string, MatchRecord>()
  incoming.forEach((r, i) => {
    const key = keys[i]
    const before = seen.get(key) ?? existing.get(key)
    const merged = mergeRecord(before, r)
    if (before && sameRecord(before, merged)) return void counts.duplicate++
    counts[before ? 'replaced' : 'added']++
    seen.set(key, merged)
    const h = merged.header
    writes.push(
      env.DB.prepare(
        `INSERT INTO records (key, event_key, match_number, team_number, scout_name, practice, data, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET event_key = excluded.event_key, match_number = excluded.match_number,
           team_number = excluded.team_number, scout_name = excluded.scout_name, practice = excluded.practice,
           data = excluded.data, updated_at = excluded.updated_at`,
      ).bind(key, h.eventKey, h.matchNumber, h.teamNumber, h.scoutName, h.practice ? 1 : 0, JSON.stringify(merged), now),
    )
  })
  if (writes.length) await env.DB.batch(writes)
  return json({ ...counts, time: now })
}

/** The record to store. A record without a `disabled` field (straight from a phone) keeps the
 * hub's disabled mark; a hub push always carries `disabled` and so can set or clear it. */
export function mergeRecord(before: MatchRecord | undefined, incoming: MatchRecord): MatchRecord {
  const { disabled, ...rest } = incoming
  const keep = 'disabled' in incoming ? disabled : before?.disabled
  return keep ? { ...rest, disabled: true } : rest
}

function sameRecord(a: MatchRecord, b: MatchRecord): boolean {
  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b))
}

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys)
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.keys(v as object)
        .sort()
        .map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]),
    )
  }
  return v
}

/** Checks the parts the server relies on; the rest of the record is stored as sent. */
export function isRecord(v: unknown): v is MatchRecord {
  if (!v || typeof v !== 'object') return false
  const r = v as Partial<MatchRecord>
  const h = r.header
  return (
    !!h &&
    typeof h.eventKey === 'string' &&
    h.eventKey.length > 0 &&
    h.eventKey.length <= 32 &&
    Number.isInteger(h.matchNumber) &&
    Number.isInteger(h.teamNumber) &&
    STATIONS.includes(h.station as string) &&
    typeof h.scoutName === 'string' &&
    h.scoutName.length <= 64 &&
    typeof h.practice === 'boolean' &&
    Array.isArray(r.log)
  )
}

// ---------- hub state ----------

async function getState(name: string, env: Env): Promise<Response> {
  const row = await env.DB.prepare('SELECT data, updated_at FROM hub_state WHERE name = ?').bind(name).first<{ data: string; updated_at: number }>()
  if (!row) return json({ data: null, updatedAt: null })
  return json({ data: JSON.parse(row.data) as unknown, updatedAt: row.updated_at })
}

async function putState(name: string, request: Request, env: Env): Promise<Response> {
  const body = await readJson<{ data?: unknown }>(request)
  if (!body || !('data' in body)) return json({ error: 'body must be { data: ... }' }, 400)
  const now = Date.now()
  await env.DB.prepare(
    'INSERT INTO hub_state (name, data, updated_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  )
    .bind(name, JSON.stringify(body.data), now)
    .run()
  return json({ updatedAt: now })
}

// ---------- The Blue Alliance ----------

async function tbaProxy(tbaPath: string, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (!env.TBA_KEY) return json({ error: 'TBA_KEY is not set on the server' }, 503)
  if (!/^\/[\w/.-]*(\?[\w=&-]*)?$/.test(tbaPath)) return json({ error: 'bad TBA path' }, 400)
  const cacheKey = new Request(`https://tba-cache.internal${tbaPath}`)
  const cache = caches.default
  const hit = await cache.match(cacheKey)
  if (hit) return hit
  const upstream = await fetch(`${TBA_BASE}${tbaPath}`, { headers: { 'X-TBA-Auth-Key': env.TBA_KEY } })
  const res = new Response(upstream.body, { status: upstream.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=60' } })
  if (upstream.ok) ctx.waitUntil(cache.put(cacheKey, res.clone()))
  return res
}

// ---------- helpers ----------

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const readOnly = () => json({ error: 'this key can only read' }, 403)

async function readJson<T>(request: Request): Promise<T | undefined> {
  if (Number(request.headers.get('Content-Length') ?? 0) > 5_000_000) return undefined
  try {
    const v = (await request.json()) as unknown
    return v && typeof v === 'object' ? (v as T) : undefined
  } catch {
    return undefined
  }
}
