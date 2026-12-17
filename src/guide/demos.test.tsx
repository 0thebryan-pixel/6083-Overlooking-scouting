// Tests: plays every guide demo from start to end (quick mode) on the real pages and checks that
// every step found what it points at, that the demo ended, and that the real saved data on the
// device was not read into or changed by the demo. Runs in both languages, since steps find
// buttons by their translated text, and as the laptop and the phone version (screen width).
import { describe, expect, it } from 'vitest'
import { waitFor } from '@testing-library/react'
import { get, set } from 'idb-keyval'
import 'fake-indexeddb/auto'
import { renderWithUi } from '../test-utils'
import { DemoPlayer } from './DemoPlayer'
import { DEMOS } from './demos'
import type { DemoEngine } from './engine'
import { isSandboxed } from '../shared/kv'

// Fixed demo data so the test can't fail at random; seeds.manual.test.tsx tries many seeds.
const SEED = 6083

describe('guide demos', () => {
  for (const device of ['laptop', 'phone'] as const)
  for (const lang of ['en', 'zh-TW'] as const)
    for (const demo of DEMOS) {
      it(`plays the ${demo.id} demo (${device}, ${lang}) to the end without missing steps`, async () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: device === 'phone' ? 390 : 1366 })
        localStorage.setItem('scout.lang', lang)
        localStorage.setItem('scout.session', 'REAL')
        localStorage.setItem('app.roster', JSON.stringify(['Real 1', 'Real 2', 'Real 3', 'Real 4', 'Real 5', 'Real 6']))
        await set('hub.records', [{ real: true }])
        const before = JSON.stringify({ ...localStorage })
        let engine: DemoEngine | undefined
        const { unmount } = renderWithUi(<DemoPlayer demo={demo} seed={SEED} instant onClose={() => {}} onEngine={(e) => (engine = e)} />, lang)
        await waitFor(() => expect(engine?.state.finished || (engine?.state.failures.length ?? 0) > 0).toBe(true), { timeout: 120_000, interval: 100 })
        expect(engine!.state.failures).toEqual([])
        unmount()
        expect(isSandboxed()).toBe(false)
        // Wait out the write quarantine, then check nothing real changed.
        await new Promise((r) => setTimeout(r, 600))
        expect(JSON.stringify({ ...localStorage })).toBe(before)
        expect(await get('hub.records')).toEqual([{ real: true }])
      }, 150_000)
    }
})
