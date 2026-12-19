// Tests: the cloud sync API, run in Cloudflare's own runtime against a local D1 database.
// Covers keys and roles, record add / duplicate / replace rules, pulls since a time, hub state,
// the TBA proxy, CORS, and the app's real sync client (src/core/cloud.ts) talking to this Worker.
import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cloudClient, syncRecords } from '../../src/core/cloud'
import type { MatchRecord, Station } from '../../src/core/match'
import { handler as worker, MAX_BATCH } from '../src/api'

const BASE = 'https://scout.test'
const TEAM = { Authorization: 'Bearer team-secret' }
const VIEW = { Authorization: 'Bearer view-secret' }

function rec(match: number, station: Station = 'red1', scout = 'Amy', extra: Partial<MatchRecord> = {}): MatchRecord {
  return {
    header: { eventKey: '2027test', matchNumber: match, teamNumber: 6083, station, scoutName: scout, practice: false },
    log: [{ action: 'score_high', phase: 'auto', t: 3 }],
    incap: [],
    noShow: false,
    tags: {},
    notes: '',
    ...extra,
  }
}

const api = (path: string, init: RequestInit = {}) => exports.default.fetch(`${BASE}/api/${path}`, init)
const post = (records: unknown[], headers: Record<string, string> = TEAM) =>
  api('records', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ records }) })
const pull = async (since = 0, event?: string) => {
  const res = await api(`records?since=${since}${event ? `&event=${event}` : ''}`, { headers: VIEW })
  return (await res.json()) as { records: MatchRecord[]; time: number }
}

// Every test starts from empty tables.
beforeEach(async () => {
  await env.DB.batch([env.DB.prepare('DELETE FROM records'), env.DB.prepare('DELETE FROM hub_state')])
})
afterEach(() => vi.restoreAllMocks())

describe('health and keys', () => {
  it('health needs no key and reports the role', async () => {
    expect(await (await api('health')).json()).toMatchObject({ ok: true, role: 'none', tba: true })
    expect(await (await api('health', { headers: TEAM })).json()).toMatchObject({ role: 'write' })
    expect(await (await api('health', { headers: VIEW })).json()).toMatchObject({ role: 'read' })
  })

  it('refuses a missing or wrong key', async () => {
    expect((await api('records')).status).toBe(401)
    expect((await api('records', { headers: { Authorization: 'Bearer nope' } })).status).toBe(401)
  })

  it('a view key can read but not write', async () => {
    expect((await api('records', { headers: VIEW })).status).toBe(200)
    expect((await post([rec(1)], VIEW)).status).toBe(403)
    expect((await api('state/notes', { method: 'PUT', headers: VIEW, body: '{"data":{}}' })).status).toBe(403)
  })

  it('unknown routes are 404', async () => {
    expect((await api('nothing', { headers: TEAM })).status).toBe(404)
    expect((await api('state/secrets', { headers: TEAM })).status).toBe(404)
  })
})

describe('records', () => {
  it('adds, then counts an identical re-send as a duplicate', async () => {
    expect(await (await post([rec(1), rec(1, 'blue2', 'Ben')])).json()).toMatchObject({ added: 2, replaced: 0, duplicate: 0 })
    expect(await (await post([rec(1)])).json()).toMatchObject({ added: 0, replaced: 0, duplicate: 1 })
    expect((await pull()).records).toHaveLength(2)
  })

  it('replaces a corrected copy from the same scout and station', async () => {
    await post([rec(2)])
    const fixed = rec(2, 'red1', 'Amy', { notes: 'fixed' })
    expect(await (await post([fixed])).json()).toMatchObject({ replaced: 1 })
    const { records } = await pull()
    expect(records).toHaveLength(1)
    expect(records[0].notes).toBe('fixed')
  })

  it('keeps the hub disabled mark when a phone re-sends, and lets the hub clear it', async () => {
    await post([{ ...rec(3), disabled: true }])
    expect(await (await post([rec(3)])).json()).toMatchObject({ duplicate: 1 })
    expect((await pull()).records[0].disabled).toBe(true)
    await post([{ ...rec(3), disabled: false }])
    expect((await pull()).records[0].disabled).toBeUndefined()
  })

  it('pull since a time returns only newer changes, and can filter by event', async () => {
    await post([rec(4)])
    const first = await pull()
    await new Promise((r) => setTimeout(r, 5))
    const other = rec(5)
    other.header.eventKey = '2027other'
    await post([other])
    const later = await pull(first.time)
    expect(later.records.map((r) => r.header.matchNumber)).toEqual([5])
    expect((await pull(0, '2027test')).records.map((r) => r.header.matchNumber)).toEqual([4])
  })

  it('rejects bad bodies and oversized batches', async () => {
    expect((await api('records', { method: 'POST', headers: TEAM, body: 'not json' })).status).toBe(400)
    expect((await post([{ header: { eventKey: 'x' } }])).status).toBe(400)
    expect((await post([{ ...rec(1), header: { ...rec(1).header, station: 'green9' } }])).status).toBe(400)
    expect((await post(Array.from({ length: MAX_BATCH + 1 }, (_, i) => rec(i + 1)))).status).toBe(413)
  })

  it('takes a whole event (480 records) in batches', async () => {
    const stations: Station[] = ['red1', 'red2', 'red3', 'blue1', 'blue2', 'blue3']
    const all = Array.from({ length: 80 }, (_, m) => stations.map((s) => rec(m + 1, s, `Scout ${s}`))).flat()
    let added = 0
    for (let i = 0; i < all.length; i += MAX_BATCH) added += ((await (await post(all.slice(i, i + MAX_BATCH))).json()) as { added: number }).added
    expect(added).toBe(480)
    expect((await pull()).records).toHaveLength(480)
  })
})

describe('hub state', () => {
  it('stores and returns a piece of hub data', async () => {
    expect(await (await api('state/picklist', { headers: TEAM })).json()).toEqual({ data: null, updatedAt: null })
    const data = { weights: { auto: 2 }, order: [6083, 1678], picked: [], dnp: [] }
    const put = await api('state/picklist', { method: 'PUT', headers: TEAM, body: JSON.stringify({ data }) })
    expect(put.status).toBe(200)
    const got = (await (await api('state/picklist', { headers: VIEW })).json()) as { data: unknown; updatedAt: number }
    expect(got.data).toEqual(data)
    expect(got.updatedAt).toBeGreaterThan(0)
  })

  it('rejects a body without data', async () => {
    expect((await api('state/notes', { method: 'PUT', headers: TEAM, body: '{}' })).status).toBe(400)
  })
})

describe('TBA proxy', () => {
  it('adds the server key and caches the answer', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('[{"key":"2027test_qm1"}]', { status: 200 }))
    const call = async () => {
      const ctx = createExecutionContext()
      const res = await worker.fetch(new Request(`${BASE}/api/tba/event/2027test/matches`, { headers: VIEW }), env, ctx)
      await waitOnExecutionContext(ctx)
      return res
    }
    const res = await call()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([{ key: '2027test_qm1' }])
    const [url, init] = spy.mock.calls[0]
    expect(String(url)).toBe('https://www.thebluealliance.com/api/v3/event/2027test/matches')
    expect(new Headers(init?.headers).get('X-TBA-Auth-Key')).toBe('tba-secret')
    await call()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('rejects odd paths', async () => {
    expect((await api('tba/event/x%0d%0a', { headers: TEAM })).status).toBe(400)
  })
})

describe('CORS', () => {
  it('answers preflight and tags responses for a browser on another site', async () => {
    const pre = await api('records', { method: 'OPTIONS', headers: { Origin: 'https://0thebryan-pixel.github.io' } })
    expect(pre.status).toBe(204)
    expect(pre.headers.get('Access-Control-Allow-Origin')).toBe('https://0thebryan-pixel.github.io')
    expect(pre.headers.get('Access-Control-Allow-Headers')).toContain('Authorization')
    const res = await api('health', { headers: { Origin: 'https://x.example' } })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://x.example')
  })
})

describe('app sync client against the real Worker', () => {
  const fetchFn = ((input: RequestInfo | URL, init?: RequestInit) => exports.default.fetch(input, init)) as typeof fetch

  it('two hubs end up with the same records', async () => {
    const hubA = cloudClient({ url: BASE, key: 'team-secret' }, fetchFn)
    const hubB = cloudClient({ url: BASE, key: 'team-secret' }, fetchFn)
    const a = await syncRecords([rec(10), rec(11, 'blue1', 'Cat')], hubA, 0, true)
    expect(a.pushed).toMatchObject({ added: 2 })
    const b = await syncRecords([rec(12, 'red3', 'Dan')], hubB, 0, true)
    expect(b.records.map((r) => r.header.matchNumber).sort()).toEqual([10, 11, 12])
    expect(b.pulled).toMatchObject({ added: 2, duplicate: 1 })
    const a2 = await syncRecords(a.records, hubA, a.time, true)
    expect(a2.records).toHaveLength(3)
    expect(a2.pulled).toMatchObject({ added: 1 })
  })

  it('a disabled mark set on one hub reaches the other', async () => {
    const hub = cloudClient({ url: BASE, key: 'team-secret' }, fetchFn)
    const first = await syncRecords([rec(20)], hub, 0, true)
    const marked = first.records.map((r) => ({ ...r, disabled: true }))
    await syncRecords(marked, hub, first.time, true)
    const viewer = await syncRecords([], cloudClient({ url: BASE, key: 'view-secret' }, fetchFn), 0, false)
    expect(viewer.pushed).toBeUndefined()
    expect(viewer.records[0].disabled).toBe(true)
  })

  it('a repeat sync uploads only new or edited records', async () => {
    const hub = cloudClient({ url: BASE, key: 'team-secret' }, fetchFn)
    const local = Array.from({ length: 30 }, (_, i) => rec(i + 1))
    const first = await syncRecords(local, hub, 0, true)
    expect(first.pushed).toMatchObject({ added: 30 })
    const again = await syncRecords(first.records, hub, first.time, true, first.sent)
    expect(again.pushed).toBeUndefined()
    const edited = again.records.map((r, i) => (i === 4 ? { ...r, notes: 'fixed' } : r))
    const third = await syncRecords([...edited, rec(31)], hub, again.time, true, again.sent)
    expect(third.pushed).toMatchObject({ added: 1, replaced: 1, duplicate: 0 })
    // What another device uploaded is not sent back up after it is pulled.
    await syncRecords([rec(40, 'blue1', 'Zed')], cloudClient({ url: BASE, key: 'team-secret' }, fetchFn), 0, true)
    const fourth = await syncRecords(third.records, hub, third.time, true, third.sent)
    expect(fourth.pulled).toMatchObject({ added: 1 })
    expect((await syncRecords(fourth.records, hub, fourth.time, true, fourth.sent)).pushed).toBeUndefined()
  })

  it('reports a wrong key clearly', async () => {
    await expect(cloudClient({ url: BASE, key: 'bad' }, fetchFn).pullRecords()).rejects.toMatchObject({ status: 401 })
  })

  it('pushes in chunks past the server limit', async () => {
    const many = Array.from({ length: 700 }, (_, i) => rec(i + 1, 'blue3', 'Eve'))
    const r = await cloudClient({ url: BASE, key: 'team-secret' }, fetchFn).pushRecords(many)
    expect(r.added).toBe(700)
  })
})
