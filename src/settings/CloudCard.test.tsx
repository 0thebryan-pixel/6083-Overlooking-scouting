// Tests: UI. Cloud sync settings save per device and test the key; the Data page shows a sync
// card only when a key is saved, and a sync merges records from a (fake) server.
import 'fake-indexeddb/auto'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import type { MatchRecord } from '../core/match'
import { recordKey } from '../core/records'
import { CloudSyncCard } from '../hub/CloudSyncCard'
import { loadEvent, loadRecords, saveRecords } from '../hub/storage'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { CloudCard } from './CloudCard'
import { loadCloudConfig, loadCloudSince, saveCloudConfig } from './cloudConfig'

/** A tiny in-memory stand-in for the Worker in cloud/: health, records, state. */
function fakeServer(keys = { write: 'team', read: 'view' }) {
  const records = new Map<string, MatchRecord>()
  const state: Record<string, unknown> = {}
  let clock = 100
  const fetchFn = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input))
    const key = new Headers(init.headers).get('Authorization')?.replace('Bearer ', '')
    const role = key === keys.write ? 'write' : key === keys.read ? 'read' : 'none'
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
    if (url.pathname === '/api/health') return json({ ok: true, role, time: clock, tba: false })
    if (role === 'none') return json({ error: 'missing or wrong key' }, 401)
    if (url.pathname === '/api/records' && init.method === 'POST') {
      const body = JSON.parse(String(init.body)) as { records: MatchRecord[] }
      for (const r of body.records) records.set(recordKey(r.header), r)
      return json({ added: body.records.length, replaced: 0, duplicate: 0, time: ++clock })
    }
    if (url.pathname === '/api/records') return json({ records: [...records.values()], time: ++clock })
    const name = url.pathname.split('/').pop()!
    if (init.method === 'PUT') {
      state[name] = (JSON.parse(String(init.body)) as { data: unknown }).data
      return json({ updatedAt: clock })
    }
    return json({ data: state[name] ?? null, updatedAt: null })
  }
  return { fetchFn: fetchFn as typeof fetch, records, state }
}

beforeEach(async () => {
  localStorage.clear()
  await saveRecords([])
})

describe('CloudCard', () => {
  it('saves the address and key, and tests the connection', async () => {
    const server = fakeServer()
    renderWithUi(<CloudCard fetchFn={server.fetchFn} />)
    const user = userEvent.setup()
    fireEvent.change(screen.getByLabelText('Server address'), { target: { value: ' https://s.dev ' } })
    fireEvent.change(screen.getByLabelText('Team key'), { target: { value: 'view' } })
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    expect(await screen.findByText('Connected. This key can only download (view key).')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Team key'), { target: { value: 'oops' } })
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    expect(await screen.findByText('Server reached, but the key is wrong.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Team key'), { target: { value: 'team' } })
    await user.click(screen.getByRole('button', { name: 'Save cloud settings' }))
    expect(loadCloudConfig()).toEqual({ url: 'https://s.dev', key: 'team' })
  })
})

describe('CloudSyncCard', () => {
  it('stays hidden until a key is saved', () => {
    renderWithUi(<CloudSyncCard onSynced={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Sync with cloud' })).not.toBeInTheDocument()
  })

  it('uploads local records, downloads others, and remembers the sync time', async () => {
    const server = fakeServer()
    server.records.set('x', makeRecord(254, 3, 2, 'blue2'))
    server.state.event = { eventKey: '2027test', schedule: [], teams: [], source: 'tba', updatedAt: 'now' }
    await saveRecords([makeRecord(6083, 1, 1)])
    saveCloudConfig({ url: 'https://s.dev', key: 'team' })
    let synced: MatchRecord[] = []
    renderWithUi(<CloudSyncCard fetchFn={server.fetchFn} onSynced={(r) => (synced = r)} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sync with cloud' }))
    expect(await screen.findByText('Synced: sent 1 new or changed, got 1 new and 0 updated.')).toBeInTheDocument()
    expect(await loadRecords()).toHaveLength(2)
    expect(synced).toHaveLength(2)
    expect(server.records.size).toBe(2)
    expect((await loadEvent())?.eventKey).toBe('2027test')
    expect(loadCloudSince()).toBeGreaterThan(0)
  })

  it('shows a clear error for a wrong key', async () => {
    saveCloudConfig({ url: 'https://s.dev', key: 'bad' })
    renderWithUi(<CloudSyncCard fetchFn={fakeServer().fetchFn} onSynced={() => {}} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sync with cloud' }))
    expect(await screen.findByText('Could not sync: Server reached, but the key is wrong.')).toBeInTheDocument()
  })
})
