// Tests: cloud sync client. Builds the right URLs and headers, sends records in chunks, turns
// server errors into clear messages, and merges pulled records like a QR scan. (The real Worker
// is tested against this same client in cloud/test/api.test.ts.)
import { describe, expect, it, vi } from 'vitest'
import { makeRecord } from '../test/fixtures'
import { apiUrl, cloudClient, CloudError, fingerprint, PUSH_CHUNK, sameRecord, syncRecords } from './cloud'

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

describe('apiUrl', () => {
  it('joins a server address and path, with or without a trailing slash', () => {
    expect(apiUrl({ url: 'https://s.example.dev/', key: 'k' }, 'health')).toBe('https://s.example.dev/api/health')
    expect(apiUrl({ url: ' https://s.example.dev ', key: 'k' }, '/records?since=1')).toBe('https://s.example.dev/api/records?since=1')
  })

  it('uses the site the app is on when the address is blank', () => {
    expect(apiUrl({ url: '', key: 'k' }, 'health', 'https://scout.team6083.org/#/hub/data')).toBe('https://scout.team6083.org/api/health')
  })
})

describe('cloudClient', () => {
  it('sends the key as a bearer token', async () => {
    const fetchFn = vi.fn(async () => ok({ ok: true, role: 'write', time: 1, tba: false }))
    await cloudClient({ url: 'https://s.dev', key: 'abc' }, fetchFn).health()
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://s.dev/api/health')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer abc')
  })

  it('splits a big push into chunks and adds up the counts', async () => {
    const fetchFn = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      const n = (JSON.parse(String(init?.body)) as { records: unknown[] }).records.length
      return ok({ added: n, replaced: 0, duplicate: 0, time: 5 })
    })
    const records = Array.from({ length: PUSH_CHUNK + 10 }, (_, i) => makeRecord(1, i + 1, 1))
    const r = await cloudClient({ url: 'https://s.dev', key: 'k' }, fetchFn).pushRecords(records)
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(r).toEqual({ added: PUSH_CHUNK + 10, replaced: 0, duplicate: 0, time: 5 })
  })

  it('turns errors into CloudError with the server message or offline', async () => {
    const denied = cloudClient({ url: 'https://s.dev', key: 'k' }, async () => new Response('{"error":"missing or wrong key"}', { status: 401 }))
    await expect(denied.pullRecords()).rejects.toMatchObject({ message: 'missing or wrong key', status: 401 })
    const offline = cloudClient({ url: 'https://s.dev', key: 'k' }, async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(offline.health()).rejects.toBeInstanceOf(CloudError)
  })
})

describe('syncRecords', () => {
  it('pushes with an explicit disabled flag, then merges pulled records', async () => {
    const local = [makeRecord(1, 1, 1), { ...makeRecord(2, 1, 1, 'red2'), disabled: true }]
    const remoteNew = makeRecord(3, 2, 4, 'blue1')
    const sent: unknown[] = []
    const fetchFn = vi.fn(async (u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST') {
        sent.push(...(JSON.parse(String(init.body)) as { records: unknown[] }).records)
        return ok({ added: 2, replaced: 0, duplicate: 0, time: 9 })
      }
      expect(String(u)).toContain('since=7')
      // The server echoes the hub's own records back (one with disabled moved to the end) plus a new one.
      const { disabled: _d, ...plain } = local[1]
      return ok({ records: [local[0], { ...plain, disabled: true }, remoteNew], time: 10 })
    })
    const res = await syncRecords(local, cloudClient({ url: 'https://s.dev', key: 'k' }, fetchFn), 7, true)
    expect(sent.map((r) => (r as { disabled: boolean }).disabled)).toEqual([false, true])
    expect(res.records).toHaveLength(3)
    expect(res.pulled).toEqual({ added: 1, replaced: 0, duplicate: 2 })
    expect(res.time).toBe(10)
  })

  it('a read-only key only pulls', async () => {
    const fetchFn = vi.fn(async () => ok({ records: [makeRecord(1, 1, 1)], time: 3 }))
    const res = await syncRecords([], cloudClient({ url: 'https://s.dev', key: 'view' }, fetchFn), 0, false)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(res.pushed).toBeUndefined()
    expect(res.records).toHaveLength(1)
  })
})

describe('fingerprint', () => {
  it('matches for equal records and changes with content', () => {
    const a = makeRecord(1, 1, 2)
    const reordered = Object.fromEntries(Object.entries(a).reverse()) as typeof a
    expect(fingerprint(reordered)).toBe(fingerprint({ ...a, disabled: false }))
    expect(fingerprint({ ...a, notes: 'x' })).not.toBe(fingerprint(a))
    expect(fingerprint({ ...a, disabled: true })).not.toBe(fingerprint(a))
  })
})

describe('sameRecord', () => {
  it('ignores key order and a missing disabled flag', () => {
    const a = makeRecord(1, 1, 2)
    const reordered = Object.fromEntries(Object.entries(a).reverse()) as typeof a
    expect(sameRecord(a, { ...reordered, disabled: false })).toBe(true)
    expect(sameRecord(a, { ...a, notes: 'x' })).toBe(false)
  })
})
